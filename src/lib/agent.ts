import { createParser } from "eventsource-parser";

export const AGENT_URL =
  (import.meta.env.VITE_AGENT_URL as string | undefined) ?? "http://127.0.0.1:8770";

export interface Attachment {
  kind: "image" | "video" | "text";
  caption?: string;
  url?: string;
  data?: string;
  mime?: string;
  frameId?: number;
  timestamp?: string;
  appName?: string;
  sourceUrl?: string;
}

export interface Citation {
  n: number;
  app?: string;
  text: string;
  frameId?: number;
  timestamp?: string;
  sourceUrl?: string;
}

export interface AgentError {
  name: string;
  message: string;
  statusCode?: number;
  isRetryable?: boolean;
}

export type StreamEvent =
  | { type: "session"; sessionID: string }
  | { type: "text"; delta: string }
  | { type: "tool-start"; tool: string; args: unknown }
  | { type: "tool-result"; tool: string; title: string }
  | { type: "attachment"; attachment: Attachment }
  | { type: "citations"; citations: Citation[] }
  | { type: "error"; error: AgentError }
  | { type: "done"; answer: string; sources: unknown[] };

export interface SessionSummary {
  id: string;
  title: string;
  updatedAt: number;
  messageCount: number;
}

export interface StoredMessage {
  id: string;
  sessionID: string;
  role: "user" | "assistant" | "tool";
  content: string;
  createdAt: number;
  attachments?: Attachment[];
  citations?: Citation[];
}

function networkError(err: unknown): AgentError {
  return {
    name: "NetworkError",
    message: err instanceof Error ? err.message : "could not reach the agent",
    isRetryable: true,
  };
}

// Thin JSON helper mirroring streamChat's error shape: a thrown fetch → retryable
// NetworkError, a non-2xx / unsuccessful envelope → APIError. Never throws.
async function apiFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<{ data?: T; error?: AgentError }> {
  let res: Response;
  try {
    res = await fetch(`${AGENT_URL}${path}`, init);
  } catch (err) {
    return { error: networkError(err) };
  }
  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload?.success) {
    return {
      error: {
        name: "APIError",
        message: payload?.error?.message ?? `HTTP ${res.status}`,
        statusCode: res.status,
        isRetryable: res.status >= 500,
      },
    };
  }
  return { data: payload.data as T };
}

export interface SessionPage {
  items: SessionSummary[];
  nextOffset: number | null;
}

export function listSessions(offset = 0, limit = 20) {
  return apiFetch<SessionPage>(`/sessions?limit=${limit}&offset=${offset}`);
}

export function renameSession(id: string, title: string) {
  return apiFetch<{ id: string; title: string }>(`/sessions/${id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ title }),
  });
}

export function getSessionMessages(id: string) {
  return apiFetch<StoredMessage[]>(`/sessions/${id}/messages`);
}

export function deleteSession(id: string) {
  return apiFetch<{ deleted: boolean }>(`/sessions/${id}`, { method: "DELETE" });
}

function isAbort(err: unknown): boolean {
  return err instanceof DOMException && err.name === "AbortError";
}

async function consumeSSE(
  res: Response,
  onEvent: (event: StreamEvent) => void,
): Promise<void> {
  const parser = createParser({
    onEvent(ev) {
      const data = ev.data ? JSON.parse(ev.data) : {};
      if (ev.event === "session") {
        onEvent({ type: "session", sessionID: data.sessionID });
      } else {
        onEvent(data as StreamEvent);
      }
    },
  });

  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      parser.feed(decoder.decode(value, { stream: true }));
    }
  } catch (err) {
    if (!isAbort(err)) throw err;
    // Stopped mid-stream: whatever text/events already reached onEvent stays —
    // we just stop reading, no error surfaced.
  }
}

// Shared by streamChat and regenerateSession: POST, stream SSE events out, or
// surface a NetworkError/APIError through the same onEvent callback (never
// throws — an abort() from the Stop button ends the stream silently instead).
async function postStream(
  path: string,
  body: unknown,
  onEvent: (event: StreamEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  let res: Response;
  try {
    res = await fetch(`${AGENT_URL}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (!isAbort(err)) onEvent({ type: "error", error: networkError(err) });
    return;
  }

  if (!res.ok || !res.body) {
    const payload = await res.json().catch(() => null);
    onEvent({
      type: "error",
      error: {
        name: "APIError",
        message: payload?.error?.message ?? `HTTP ${res.status}`,
        statusCode: res.status,
        isRetryable: res.status >= 500,
      },
    });
    return;
  }

  try {
    await consumeSSE(res, onEvent);
  } catch (err) {
    onEvent({ type: "error", error: networkError(err) });
  }
}

export function streamChat(
  body: { message: string; sessionID?: string },
  onEvent: (event: StreamEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  return postStream("/chat", body, onEvent, signal);
}

export function regenerateSession(
  sessionID: string,
  onEvent: (event: StreamEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  return postStream(`/sessions/${sessionID}/regenerate`, undefined, onEvent, signal);
}

export function editMessage(
  sessionID: string,
  messageId: string,
  content: string,
  onEvent: (event: StreamEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  return postStream(
    `/sessions/${sessionID}/messages/${messageId}/edit`,
    { content },
    onEvent,
    signal,
  );
}
