import { APICallError, RetryError } from "ai";

export type AgentError =
  | { name: "AbortedError"; message: string; isRetryable: false }
  | { name: "AuthError"; message: string; statusCode?: number; isRetryable: false }
  | { name: "APIError"; message: string; statusCode?: number; isRetryable: boolean }
  | { name: "ContextOverflowError"; message: string; isRetryable: false }
  | { name: "UnknownError"; message: string; isRetryable: false };

export function fromError(err: unknown): AgentError {
  // Unwrap the AI SDK RetryError to classify the underlying cause.
  if (RetryError.isInstance(err)) {
    const last = err.lastError ?? err.errors?.[err.errors.length - 1];
    if (last && last !== err) return fromError(last);
  }

  if (err instanceof DOMException && err.name === "AbortError") {
    return { name: "AbortedError", message: "request was cancelled", isRetryable: false };
  }

  if (APICallError.isInstance(err)) {
    const status = err.statusCode;
    if (status === 401 || status === 403) {
      return {
        name: "AuthError",
        message: "LLM authentication failed — check the API key",
        statusCode: status,
        isRetryable: false,
      };
    }
    const isRetryable = err.isRetryable ?? (status === 429 || (status ?? 0) >= 500);
    return {
      name: "APIError",
      message:
        status === 429
          ? "Rate limited by the model provider — please retry shortly."
          : err.message,
      statusCode: status,
      isRetryable,
    };
  }

  const message = err instanceof Error ? err.message : String(err);

  // Message-based detection for errors that didn't survive as APICallError
  // (e.g. wrapped by RetryError). This is what lets a 429 trigger fallback.
  if (/quota|rate.?limit|429|resource_exhausted/i.test(message)) {
    return {
      name: "APIError",
      message: "Rate limited by the model provider — please retry shortly.",
      statusCode: 429,
      isRetryable: true,
    };
  }
  if (/context (length|window)|maximum.*tokens|too many tokens/i.test(message)) {
    return { name: "ContextOverflowError", message, isRetryable: false };
  }
  return { name: "UnknownError", message, isRetryable: false };
}
