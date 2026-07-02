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
  | { type: "error"; error: AgentError }
  | { type: "done"; answer: string; sources: unknown[] };

export async function streamChat(
  body: { message: string; sessionID?: string },
  onEvent: (event: StreamEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  let res: Response;
  try {
    res = await fetch(`${AGENT_URL}/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
  } catch (err) {
    onEvent({
      type: "error",
      error: {
        name: "NetworkError",
        message:
          err instanceof Error ? err.message : "could not reach the agent",
        isRetryable: true,
      },
    });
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

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    parser.feed(decoder.decode(value, { stream: true }));
  }
}
