// Bounded fetch: combine the caller's abort signal with a hard timeout so a slow
// or saturated upstream (e.g. the cognee bridge mid-ingest) can never hang a tool
// call indefinitely. On timeout the fetch rejects; the tool surfaces it as an
// error string and the agent moves on to another tool.
export async function fetchWithTimeout(
  input: string | URL,
  init: RequestInit & { signal?: AbortSignal | null } = {},
  timeoutMs = 20_000,
): Promise<Response> {
  const timeout = AbortSignal.timeout(timeoutMs);
  const signal = init.signal
    ? AbortSignal.any([init.signal, timeout])
    : timeout;
  try {
    return await fetch(input, { ...init, signal });
  } catch (err) {
    if (timeout.aborted && !(init.signal?.aborted)) {
      throw new Error(`request timed out after ${timeoutMs / 1000}s`);
    }
    throw err;
  }
}
