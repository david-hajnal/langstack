#!/usr/bin/env node

import * as readline from 'readline';
import { invokeGraph } from './graph.js';
import { shutdownTracing, isTracingEnabled } from './tracing.js';

/**
 * Interactive chat CLI entry point
 */
async function main() {
  console.log('🚀 LangStack - Interactive Chat with Local LLM');
  console.log('=' .repeat(50));
  console.log(`🔍 Tracing: ${isTracingEnabled ? '✅ Enabled' : '⚠️  Disabled (no Langfuse credentials)'}`);
  console.log('💡 Type your message and press Enter');
  console.log('💡 Type "exit", "quit", or press Ctrl+C to exit');
  console.log('=' .repeat(50));
  console.log();

  // Create readline interface for interactive input
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: '👤 You: ',
  });

  // Maintain conversation history across multiple turns
  let conversationMessages: any[] = [];

  // Handle graceful shutdown
  const shutdown = async () => {
    console.log('\n\n👋 Goodbye!');
    rl.close();
    await shutdownTracing();
    process.exit(0);
  };

  // Handle Ctrl+C
  rl.on('SIGINT', shutdown);

  // Show initial prompt
  rl.prompt();

  // Handle each line of input
  rl.on('line', async (input: string) => {
    const message = input.trim();

    // Check for exit commands
    if (message.toLowerCase() === 'exit' || message.toLowerCase() === 'quit') {
      await shutdown();
      return;
    }

    // Skip empty messages
    if (!message) {
      rl.prompt();
      return;
    }

    try {
      // Invoke the graph with the user message and conversation history
      const result = await invokeGraph(message, conversationMessages);

      // Update conversation history with the result
      conversationMessages = result.messages;

      console.log('\n🤖 Assistant:');
      console.log(result.response);
      console.log();
    } catch (error) {
      console.error('\n❌ Error:', error instanceof Error ? error.message : String(error));

      // Provide helpful troubleshooting hints
      if (error instanceof Error) {
        const errorMsg = error.message.toLowerCase();

        if (errorMsg.includes('econnrefused') || errorMsg.includes('fetch failed')) {
          console.error('\n💡 Troubleshooting:');
          console.error('   - Is your local LLM server running?');
          console.error('   - Check OPENAI_BASE_URL in .env');
          console.error('   - Try: curl $OPENAI_BASE_URL/models');
        } else if (errorMsg.includes('404') || errorMsg.includes('not found')) {
          console.error('\n💡 Troubleshooting:');
          console.error('   - Your LLM endpoint may not support the OpenAI API format');
          console.error('   - Verify the base URL and model name are correct');
        } else if (errorMsg.includes('tool') || errorMsg.includes('function')) {
          console.error('\n💡 Troubleshooting:');
          console.error('   - Your local LLM may not support tool/function calling');
          console.error('   - Consider using a proxy like LiteLLM that adds tool support');
          console.error('   - Or use a model that natively supports function calling');
        }
      }
      console.log();
    }

    // Show prompt for next input
    rl.prompt();
  });

  // Handle readline close
  rl.on('close', async () => {
    await shutdownTracing();
    process.exit(0);
  });
}

// Run the CLI
main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
