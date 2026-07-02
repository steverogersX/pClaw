import { useCallback, useRef, useState } from "react";
import {
  streamChat,
  type AgentError,
  type Attachment,
  type StreamEvent,
} from "@/lib/agent";

export interface ToolCall {
  tool: string;
  title?: string;
  state: "running" | "done";
}

export interface UIMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  tools: ToolCall[];
  attachments: Attachment[];
  error?: AgentError;
  streaming: boolean;
}

function reduce(m: UIMessage, e: StreamEvent): UIMessage {
  switch (e.type) {
    case "text":
      return { ...m, text: m.text + e.delta };
    case "tool-start":
      return { ...m, tools: [...m.tools, { tool: e.tool, state: "running" }] };
    case "tool-result": {
      let patched = false;
      const tools = m.tools.map((t) => {
        if (!patched && t.state === "running" && t.tool === e.tool) {
          patched = true;
          return { ...t, state: "done" as const, title: e.title };
        }
        return t;
      });
      return { ...m, tools };
    }
    case "attachment":
      return { ...m, attachments: [...m.attachments, e.attachment] };
    case "error":
      return { ...m, error: e.error, streaming: false };
    case "done":
      return { ...m, streaming: false };
    default:
      return m;
  }
}

export function useChat() {
  const [messages, setMessages] = useState<UIMessage[]>([]);
  const [status, setStatus] = useState<"idle" | "streaming">("idle");
  const sessionRef = useRef<string | undefined>(undefined);
  const lastUserRef = useRef<string>("");
  const abortRef = useRef<AbortController | null>(null);

  const run = useCallback(async (text: string) => {
    lastUserRef.current = text;
    const assistantId = crypto.randomUUID();
    setMessages((prev) => [
      ...prev,
      { id: crypto.randomUUID(), role: "user", text, tools: [], attachments: [], streaming: false },
      { id: assistantId, role: "assistant", text: "", tools: [], attachments: [], streaming: true },
    ]);
    setStatus("streaming");

    const ac = new AbortController();
    abortRef.current = ac;

    await streamChat(
      { message: text, sessionID: sessionRef.current },
      (e) => {
        if (e.type === "session") {
          sessionRef.current = e.sessionID;
          return;
        }
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? reduce(m, e) : m)),
        );
      },
      ac.signal,
    );

    setMessages((prev) =>
      prev.map((m) => (m.id === assistantId ? { ...m, streaming: false } : m)),
    );
    setStatus("idle");
  }, []);

  const send = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (trimmed && status !== "streaming") void run(trimmed);
    },
    [run, status],
  );

  const retry = useCallback(() => {
    if (!lastUserRef.current || status === "streaming") return;
    setMessages((prev) => {
      const next = [...prev];
      while (next.length && next[next.length - 1].role === "assistant") next.pop();
      if (next.length && next[next.length - 1].role === "user") next.pop();
      return next;
    });
    void run(lastUserRef.current);
  }, [run, status]);

  const stop = useCallback(() => abortRef.current?.abort(), []);

  return { messages, status, send, retry, stop, sessionID: sessionRef.current };
}
