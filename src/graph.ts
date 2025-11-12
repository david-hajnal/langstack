import { StateGraph, Annotation, END } from '@langchain/langgraph';
import { AIMessage, HumanMessage, ToolMessage, BaseMessage } from '@langchain/core/messages';
import { llm } from './llm.js';
import { tools } from './tools.js';
import { withTrace, withSpan, isTracingEnabled } from './tracing.js';
import { v4 as uuidv4 } from 'uuid';

/**
 * State definition for the graph.
 * Uses LangGraph's Annotation to define typed state with reducers.
 */
const GraphState = Annotation.Root({
  messages: Annotation<BaseMessage[]>({
    reducer: (current, update) => current.concat(update),
    default: () => [],
  }),
  input: Annotation<string>(),
  output: Annotation<string>(),
});

type GraphStateType = typeof GraphState.State;

/**
 * Agent node that processes messages and handles tool calls.
 * This node:
 * 1. Binds tools to the LLM
 * 2. Invokes the LLM with the current messages
 * 3. Handles tool calls if present
 * 4. Returns the final response
 */
async function agentNode(state: GraphStateType, trace?: any) {
  const spanFn = async () => {
    // Bind tools to the LLM so it can call them
    const llmWithTools = llm.bindTools(tools);

    // Invoke the LLM with current messages
    const response = await llmWithTools.invoke(state.messages);

    // Log token usage if available and tracing is enabled
    if (isTracingEnabled && response.response_metadata?.tokenUsage) {
      trace?.update({
        usage: response.response_metadata.tokenUsage,
      });
    }

    return { messages: [response] };
  };

  if (trace && isTracingEnabled) {
    return await withSpan(trace, 'agent-node', spanFn);
  } else {
    return await spanFn();
  }
}

/**
 * Tool execution node that processes tool calls from the LLM.
 * Executes the requested tools and returns ToolMessage results.
 */
async function toolNode(state: GraphStateType, trace?: any) {
  const spanFn = async () => {
    const lastMessage = state.messages[state.messages.length - 1];

    // Only process if the last message is an AIMessage with tool calls
    if (!(lastMessage instanceof AIMessage) || !lastMessage.tool_calls?.length) {
      return { messages: [] };
    }

    const toolMessages: ToolMessage[] = [];

    // Execute each tool call
    for (const toolCall of lastMessage.tool_calls) {
      const tool = tools.find((t) => t.name === toolCall.name);

      if (!tool) {
        // Tool not found - return error message
        toolMessages.push(
          new ToolMessage({
            tool_call_id: toolCall.id || uuidv4(),
            content: `Error: Tool '${toolCall.name}' not found`,
            name: toolCall.name,
          })
        );
        continue;
      }

      try {
        // Invoke the tool with the provided arguments
        const result = await tool.invoke(toolCall.args as any);

        toolMessages.push(
          new ToolMessage({
            tool_call_id: toolCall.id || uuidv4(),
            content: result as string,
            name: toolCall.name,
          })
        );
      } catch (error) {
        // Tool execution failed - return error message
        toolMessages.push(
          new ToolMessage({
            tool_call_id: toolCall.id || uuidv4(),
            content: `Error executing tool: ${error instanceof Error ? error.message : String(error)}`,
            name: toolCall.name,
          })
        );
      }
    }

    return { messages: toolMessages };
  };

  if (trace && isTracingEnabled) {
    return await withSpan(trace, 'tool-node', spanFn);
  } else {
    return await spanFn();
  }
}

/**
 * Router function that decides whether to continue to tools or end.
 * Returns 'tools' if the last message has tool calls, otherwise 'end'.
 */
function shouldContinue(state: GraphStateType): 'tools' | typeof END {
  const lastMessage = state.messages[state.messages.length - 1];

  // If the last message has tool calls, route to tools node
  if (lastMessage instanceof AIMessage && lastMessage.tool_calls?.length) {
    return 'tools';
  }

  // Otherwise, we're done
  return END;
}

/**
 * Build the LangGraph workflow.
 * The graph has two nodes:
 * - agent: processes messages and may call tools
 * - tools: executes tool calls and returns results
 */
const workflow = new StateGraph(GraphState)
  .addNode('agent', agentNode)
  .addNode('tools', toolNode)
  .addEdge('__start__', 'agent')
  .addConditionalEdges('agent', shouldContinue, {
    tools: 'tools',
    [END]: END,
  })
  .addEdge('tools', 'agent');

/**
 * Compiled graph application
 */
export const app = workflow.compile();

/**
 * Invoke the graph with a user message.
 * Wraps execution in a trace for observability.
 *
 * @param input - User message to process
 * @param previousMessages - Optional array of previous messages for conversation context
 * @param systemPrompt - Optional system prompt (default provides tool usage instructions)
 * @returns Object with assistant response and updated message history
 */
export async function invokeGraph(
  input: string,
  previousMessages: BaseMessage[] = [],
  systemPrompt = 'You are a helpful assistant. Use the available tools when needed to answer questions accurately.'
): Promise<{ response: string; messages: BaseMessage[] }> {
  return await withTrace(
    'graph-invoke',
    {
      input,
      systemPrompt,
    },
    async (trace) => {
      // Build message array: system prompt (if first message), previous messages, and new user message
      const messages: BaseMessage[] = [];

      // Add system prompt only if this is the first message
      if (previousMessages.length === 0) {
        messages.push(new HumanMessage({ content: systemPrompt, name: 'system' }));
      } else {
        // Include all previous messages for context
        messages.push(...previousMessages);
      }

      // Add the new user message
      messages.push(new HumanMessage({ content: input }));

      // Build initial state
      const initialState = {
        messages,
        input,
        output: '',
      };

      // Invoke the graph
      const result = await app.invoke(initialState, {
        configurable: {
          thread_id: uuidv4(),
        },
      });

      // Extract the final message
      const resultMessages = result.messages;
      const lastMessage = resultMessages[resultMessages.length - 1];

      let output = '';
      if (lastMessage instanceof AIMessage) {
        output = lastMessage.content as string;
      } else {
        output = String(lastMessage.content);
      }

      // Update trace with output
      trace?.update({
        output,
      });

      return {
        response: output,
        messages: resultMessages,
      };
    }
  );
}
