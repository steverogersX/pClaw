import { APICallError } from "ai";

export type AgentError =
  | { name: "AbortedError"; message: string }
  | { name: "AuthError"; message: string; statusCode?: number; isRetryable: false }
  | { name: "APIError"; message: string; statusCode?: number; isRetryable: boolean }
  | { name: "ContextOverflowError"; message: string; isRetryable: false }
  | { name: "UnknownError"; message: string; isRetryable: false };

export function fromError(err: unknown): AgentError {
  if (err instanceof DOMException && err.name === "AbortError") {
    return { name: "AbortedError", message: "request was cancelled" };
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
  if (/context (length|window)|maximum.*tokens|too many tokens/i.test(message)) {
    return { name: "ContextOverflowError", message, isRetryable: false };
  }
  return { name: "UnknownError", message, isRetryable: false };
}
