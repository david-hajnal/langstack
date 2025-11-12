import { Langfuse } from 'langfuse';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Initialize Langfuse client for tracing.
 * If credentials are not provided, the client will be initialized but tracing will be a no-op.
 */
const langfuse = new Langfuse({
  publicKey: process.env.LANGFUSE_PUBLIC_KEY,
  secretKey: process.env.LANGFUSE_SECRET_KEY,
  baseUrl: process.env.LANGFUSE_HOST || 'https://cloud.langfuse.com',
  // Don't throw if keys are missing - allow graceful degradation
  enabled: !!(process.env.LANGFUSE_PUBLIC_KEY && process.env.LANGFUSE_SECRET_KEY),
});

/**
 * Check if Langfuse tracing is enabled
 */
export const isTracingEnabled = !!(
  process.env.LANGFUSE_PUBLIC_KEY && process.env.LANGFUSE_SECRET_KEY
);

/**
 * Wrapper function to trace execution of async operations.
 * Creates a trace with spans for observability.
 *
 * @param name - Name of the operation being traced
 * @param metadata - Optional metadata to attach to the trace
 * @param fn - Async function to execute and trace
 * @returns Result of the function execution
 */
export async function withTrace<T>(
  name: string,
  metadata: Record<string, any> = {},
  fn: (trace: ReturnType<typeof langfuse.trace>) => Promise<T>
): Promise<T> {
  if (!isTracingEnabled) {
    // If tracing is disabled, just execute the function without tracing
    const dummyTrace = {
      span: () => ({
        end: () => {},
        update: () => {},
      }),
      update: () => {},
    } as any;
    return await fn(dummyTrace);
  }

  const trace = langfuse.trace({
    name,
    metadata,
  });

  try {
    const result = await fn(trace);

    // Mark trace as successful
    trace.update({
      output: result,
    });

    return result;
  } catch (error) {
    // Record error in trace
    // Note: Langfuse API v3+ doesn't support level/statusMessage properties
    throw error;
  } finally {
    // Ensure traces are flushed to Langfuse
    await langfuse.flushAsync();
  }
}

/**
 * Create a span within a trace for detailed operation tracking
 *
 * @param trace - Parent trace object
 * @param name - Name of the span
 * @param fn - Function to execute within the span
 * @returns Result of the function execution
 */
export async function withSpan<T>(
  trace: ReturnType<typeof langfuse.trace>,
  name: string,
  fn: () => Promise<T>
): Promise<T> {
  if (!isTracingEnabled) {
    return await fn();
  }

  const span = trace.span({
    name,
  });

  try {
    const result = await fn();

    span.update({
      output: result,
    });

    return result;
  } catch (error) {
    // Record error in span
    // Note: Langfuse API v3+ doesn't support level/statusMessage properties
    throw error;
  } finally {
    span.end();
  }
}

/**
 * Flush all pending traces. Call this before application exit.
 */
export async function flushTraces(): Promise<void> {
  if (isTracingEnabled) {
    await langfuse.flushAsync();
  }
}

/**
 * Shutdown Langfuse client gracefully
 */
export async function shutdownTracing(): Promise<void> {
  if (isTracingEnabled) {
    await langfuse.shutdownAsync();
  }
}

export { langfuse };
