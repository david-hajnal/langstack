# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

LangStack is a TypeScript application that demonstrates integration between LangChain, LangGraph, local OpenAI-compatible LLMs, and Langfuse tracing. It's built as a production-ready starter template using modern ESM modules.

## Build & Development Commands

```bash
# Development (runs TypeScript directly)
pnpm dev
pnpm dev --msg "custom message"

# Build to JavaScript
pnpm build

# Run production build
pnpm start

# Testing
pnpm test              # Run all tests
pnpm test --watch      # Watch mode

# Code quality
pnpm lint              # Check linting
pnpm format            # Format with Prettier
```

## Architecture

### Core Components

**src/llm.ts** - LLM Client Configuration
- Configures ChatOpenAI from `@langchain/openai` to point at local endpoint
- Reads `OPENAI_BASE_URL` and `OPENAI_API_KEY` from environment
- Exports configured `llm` instance and `MODEL_NAME` constant

**src/tracing.ts** - Observability Layer
- Initializes Langfuse client for tracing
- Exports `withTrace()` and `withSpan()` helpers for wrapping async operations
- Gracefully degrades when Langfuse credentials are missing (no-op mode)
- Key functions: `flushTraces()`, `shutdownTracing()`
- Always check `isTracingEnabled` before creating trace-specific logic

**src/tools.ts** - Tool Definitions
- Uses Zod schemas for type-safe tool parameter validation
- `getWeatherData()`: Pure function with deterministic output (for testing)
- `getWeatherTool`: LangChain tool wrapper using `@langchain/core/tools`
- Exports `tools` array containing all available tools

**src/graph.ts** - LangGraph Workflow
- Defines state using `Annotation.Root()` from `@langchain/langgraph`
- Two-node graph: `agent` (LLM + tool binding) and `tools` (execution)
- `shouldContinue()` router: checks if last message has tool_calls
- `invokeGraph()`: High-level API that wraps graph execution with tracing
- Graph execution is always wrapped in a Langfuse trace when enabled

**src/index.ts** - CLI Entry Point
- Parses `--msg` flag for user input
- Calls `invokeGraph()` and displays results
- Includes error handling with helpful troubleshooting hints
- Ensures `shutdownTracing()` is called on exit

### Design Patterns

**ESM Modules**: All imports must use `.js` extensions (TypeScript ESM requirement). When creating new files or importing, always use:
```typescript
import { something } from './module.js';  // Correct
import { something } from './module';     // Wrong - will fail at runtime
```

**Error Handling**: The CLI provides contextual troubleshooting based on error messages (connection refused, 404, tool calling errors). When adding new features that might fail, follow this pattern.

**Tracing Integration**: All major operations should be wrapped with `withTrace()` or `withSpan()`. The pattern is:
```typescript
await withTrace('operation-name', { metadata }, async (trace) => {
  // Your code
  await withSpan(trace, 'sub-operation', async () => {
    // Sub-operation
  });
});
```

**Tool Development**: Tools follow a standard pattern:
1. Define Zod schema for parameters
2. Implement pure function with business logic
3. Wrap in LangChain `tool()` with name, description, schema
4. Add to `tools` array

### State Management

The graph uses LangGraph's `Annotation` system:
- `messages`: Array of BaseMessage (with concat reducer)
- `input`: String user input
- `output`: String final response

Messages flow through the graph and accumulate in the `messages` array. The `shouldContinue` function inspects the last message to determine routing.

### Tool Call Loop

The graph implements a tool-calling loop:
1. Agent receives messages, binds tools to LLM, gets response
2. If response contains `tool_calls`, route to `tools` node
3. Tools node executes each tool call, creates ToolMessage results
4. Route back to agent with tool results appended
5. Agent produces final response, ends

## Local LLM Integration

The application expects an OpenAI-compatible endpoint at `OPENAI_BASE_URL`. Common setups:
- **Ollama**: `http://localhost:11434/v1` (limited tool support)
- **LiteLLM**: Recommended proxy that adds tool support to any model
- **LM Studio**: `http://localhost:1234/v1`
- **vLLM**: Custom port, usually `http://localhost:8000/v1`

When debugging LLM connection issues:
1. Test endpoint with `curl $OPENAI_BASE_URL/models`
2. Verify model name in `.env` matches available model
3. Check if model supports tool/function calling

## Configuration

Environment variables (`.env`):
- `OPENAI_BASE_URL`: Required - LLM endpoint
- `OPENAI_API_KEY`: Required - Can be any string for local servers
- `LANGFUSE_PUBLIC_KEY`: Optional - Enables tracing
- `LANGFUSE_SECRET_KEY`: Optional - Enables tracing
- `LANGFUSE_HOST`: Optional - Defaults to cloud.langfuse.com

## Testing Strategy

Tests use Vitest with the following approaches:
- **Unit tests** for pure functions (see `src/tools.test.ts`)
- Test deterministic behavior where possible
- Tests don't require actual LLM or Langfuse connections
- Use TypeScript's type system to catch errors at compile time

When adding new tools, create corresponding test files with deterministic test cases.

## Common Modifications

**Adding a new tool**:
1. Define Zod schema in `src/tools.ts`
2. Implement pure function
3. Create tool wrapper with `tool()`
4. Add to `tools` array
5. Write unit tests in `src/tools.test.ts`

**Changing LLM parameters**:
Edit `src/llm.ts` - modify temperature, maxTokens, or other ChatOpenAI options.

**Customizing the graph**:
Edit `src/graph.ts` - add nodes, change routing logic, or modify state schema.

**Adding tracing to new operations**:
Import `withTrace` or `withSpan` from `src/tracing.ts` and wrap async operations.

## TypeScript Configuration

- Strict mode enabled
- Module resolution: bundler (modern)
- Target: ES2022
- Output: `dist/` directory
- Source: `src/` directory

All code must be properly typed. Avoid `any` where possible (ESLint warns).

## Dependencies

**Runtime**:
- `@langchain/core`, `@langchain/openai`: LLM abstractions
- `langgraph`: State graph workflow
- `langfuse`: Observability
- `zod`: Schema validation
- `uuid`: Unique identifiers
- `dotenv`: Environment configuration

**Dev**:
- `typescript`, `ts-node`: TypeScript tooling
- `vitest`: Testing framework
- `eslint`, `prettier`: Code quality
- `@typescript-eslint/*`: TypeScript linting rules
