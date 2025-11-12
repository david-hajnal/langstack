import { ChatOpenAI } from '@langchain/openai';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

/**
 * Configure OpenAI client to point at a local OpenAI-compatible LLM endpoint.
 *
 * This works with any server that implements the OpenAI Chat Completions API:
 * - Ollama (with OpenAI shim)
 * - vLLM
 * - LM Studio
 * - LocalAI
 * - LiteLLM proxy
 *
 * The API key can be any string; most local servers ignore it.
 */
export const llm = new ChatOpenAI({
  modelName: 'gpt-oss',
  configuration: {
    baseURL: process.env.OPENAI_BASE_URL || 'http://127.0.0.1:11234/v1',
    apiKey: process.env.OPENAI_API_KEY || 'dev',
  },
  temperature: 0.7,
  maxTokens: 2000,
});

/**
 * Export model name for reference
 */
export const MODEL_NAME = 'gpt-oss';
