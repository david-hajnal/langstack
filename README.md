# LangStack

A minimal, production-ready TypeScript starter that combines **LangChain + LangGraph** with a **local OpenAI-compatible LLM** and **Langfuse tracing**.

## Features

- 🚀 **LangChain & LangGraph**: Build stateful, multi-step AI workflows
- 🖥️  **Local LLM Support**: Works with any OpenAI-compatible endpoint (Ollama, vLLM, LM Studio, LocalAI)
- 🔍 **Langfuse Tracing**: Optional observability and debugging
- 🛠️  **Tool Calling**: Example weather tool with function calling support
- 📦 **TypeScript ESM**: Modern, fully typed codebase
- ✅ **Testing**: Unit tests with Vitest
- 🎨 **Code Quality**: ESLint + Prettier configured

## Prerequisites

- **Node.js** 20+
- **pnpm** (or npm/yarn)
- **Local LLM Server** running an OpenAI-compatible endpoint

## Quick Start

### 1. Install Dependencies

```bash
pnpm install
# or: npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
```

Edit `.env` with your settings:

```env
# Local OpenAI-compatible LLM endpoint
OPENAI_BASE_URL=http://localhost:11434/v1
OPENAI_API_KEY=dev

# Langfuse tracing (optional - leave blank to disable)
LANGFUSE_PUBLIC_KEY=pk_xxx
LANGFUSE_SECRET_KEY=sk_xxx
LANGFUSE_HOST=https://cloud.langfuse.com
```

### 3. Start Local LLM Server

Choose one of these options:

#### Option A: Ollama with OpenAI compatibility

```bash
# Install Ollama: https://ollama.ai
ollama serve

# In another terminal, pull a model
ollama pull llama3.2

# The OpenAI-compatible endpoint is at: http://localhost:11434/v1
```

**Note**: You'll need to update `.env` to use an actual model name like `llama3.2` instead of `gpt-oss`.

#### Option B: LM Studio

1. Download [LM Studio](https://lmstudio.ai)
2. Load a model that supports function calling (e.g., Hermes, Functionary)
3. Start the local server (usually `http://localhost:1234/v1`)
4. Update `OPENAI_BASE_URL` in `.env`

#### Option C: vLLM

```bash
# Install vLLM
pip install vllm

# Start server with OpenAI-compatible API
vllm serve <model-name> --api-key dev --port 8000

# Update .env: OPENAI_BASE_URL=http://localhost:8000/v1
```

#### Option D: LiteLLM Proxy (Recommended for Tool Support)

```bash
# Install LiteLLM
pip install litellm[proxy]

# Start proxy pointing to your local LLM
litellm --model ollama/llama3.2 --port 11434

# Provides OpenAI-compatible API with tool calling support
```

### 4. Run the Application

```bash
# Development mode
pnpm dev

# Or with a custom message
pnpm dev --msg "What's the weather in Boston?"

# Production mode
pnpm build
pnpm start
```

## Development

### Available Scripts

```bash
# Run in development mode
pnpm dev

# Build TypeScript to JavaScript
pnpm build

# Run built application
pnpm start

# Run tests
pnpm test

# Run tests in watch mode
pnpm test --watch

# Lint code
pnpm lint

# Format code
pnpm format
```

### Project Structure

```
langstack/
├── src/
│   ├── index.ts       # CLI entry point
│   ├── llm.ts         # OpenAI client configuration
│   ├── tracing.ts     # Langfuse tracing utilities
│   ├── tools.ts       # Tool definitions (weather example)
│   ├── graph.ts       # LangGraph workflow
│   └── tools.test.ts  # Unit tests
├── dist/              # Compiled JavaScript (after build)
├── package.json
├── tsconfig.json
└── .env
```

### How It Works

1. **LLM Client** (`src/llm.ts`): Configures a ChatOpenAI client pointing to your local LLM endpoint

2. **Tools** (`src/tools.ts`): Defines tools using Zod schemas that the LLM can call. Example: `getWeather(city: string)`

3. **Graph** (`src/graph.ts`): LangGraph workflow with two nodes:
   - `agent`: Processes messages and decides whether to call tools
   - `tools`: Executes tool calls and returns results back to the agent

4. **Tracing** (`src/tracing.ts`): Optional Langfuse integration for observability. Gracefully degrades if credentials are missing.

5. **CLI** (`src/index.ts`): Command-line interface that accepts `--msg` flag and displays results

## Troubleshooting

### Connection Refused / Fetch Failed

```
❌ Error: fetch failed
```

**Solution**:
- Ensure your local LLM server is running
- Verify `OPENAI_BASE_URL` in `.env` matches your server
- Test with: `curl http://localhost:11434/v1/models`

### 404 / Endpoint Not Found

```
❌ Error: 404 Not Found
```

**Solution**:
- Your endpoint URL may be incorrect
- Verify the path includes `/v1` (e.g., `http://localhost:11434/v1`)
- Check your local server's documentation for the correct base URL

### 501 / Tool Calling Not Supported

```
❌ Error: 501 Not Implemented (tool_choice)
```

**Solution**:
- Your local LLM may not support tool/function calling
- Use a model that supports function calling (e.g., Hermes, Functionary, Mistral)
- Consider using **LiteLLM** as a proxy to add tool support:
  ```bash
  pip install litellm[proxy]
  litellm --model ollama/llama3.2
  ```

### CORS Errors

**Solution**:
- Most local LLM servers allow CORS by default
- If needed, configure your server to allow requests from your application
- Check your LLM server's documentation for CORS settings

### Langfuse Connection Issues

**Solution**:
- Langfuse tracing is optional - the app works without it
- If keys are missing, tracing becomes a no-op (no errors)
- Verify your keys at [cloud.langfuse.com](https://cloud.langfuse.com)
- Check `LANGFUSE_HOST` is correct (default: `https://cloud.langfuse.com`)

### TypeScript Module Resolution Errors

**Solution**:
- Ensure you're using Node 20+
- Verify all imports end with `.js` extension (ESM requirement)
- Check `tsconfig.json` has `"moduleResolution": "bundler"`

## Adding New Tools

Create a new tool in `src/tools.ts`:

```typescript
import { z } from 'zod';
import { tool } from '@langchain/core/tools';

const CalculatorSchema = z.object({
  expression: z.string().describe('Mathematical expression to evaluate'),
});

export const calculatorTool = tool(
  async ({ expression }) => {
    // Implement your tool logic
    const result = eval(expression); // Note: eval is dangerous in production!
    return JSON.stringify({ result });
  },
  {
    name: 'calculator',
    description: 'Evaluates mathematical expressions',
    schema: CalculatorSchema,
  }
);

// Add to tools array
export const tools = [getWeatherTool, calculatorTool];
```

## Testing

Run tests with Vitest:

```bash
# Run all tests
pnpm test

# Watch mode
pnpm test --watch

# With coverage
pnpm test --coverage
```

## Langfuse Tracing

To enable tracing:

1. Sign up at [langfuse.com](https://langfuse.com)
2. Create a project and get your API keys
3. Add keys to `.env`:
   ```env
   LANGFUSE_PUBLIC_KEY=pk_xxx
   LANGFUSE_SECRET_KEY=sk_xxx
   LANGFUSE_HOST=https://cloud.langfuse.com
   ```

You'll then see:
- High-level trace for each graph invocation
- Spans for agent and tool execution
- Token usage metrics
- Error tracking

## Production Deployment

For production use:

1. **Build the application**:
   ```bash
   pnpm build
   ```

2. **Set environment variables** in your deployment platform

3. **Run with Node**:
   ```bash
   node dist/index.js --msg "Your message"
   ```

4. **Consider**:
   - Using a process manager (PM2, systemd)
   - Implementing rate limiting
   - Adding authentication for your LLM endpoint
   - Using a production-grade LLM deployment (not just local development servers)
   - Implementing proper error handling and retries

## Compatible LLM Servers

This starter works with any OpenAI-compatible API:

| Server | Tool Calling | Setup Difficulty | Best For |
|--------|--------------|------------------|----------|
| **LiteLLM** | ✅ Yes | Easy | Development (adds tool support to any LLM) |
| **Ollama** | ⚠️  Limited | Easy | Quick local testing |
| **LM Studio** | ✅ Yes | Easy | GUI-based local development |
| **vLLM** | ✅ Yes | Medium | High-performance production |
| **LocalAI** | ✅ Yes | Medium | Self-hosted alternative |
| **OpenAI** | ✅ Yes | Easy | Production (not local) |

## License

MIT

## Contributing

Contributions welcome! Please open an issue or PR.
