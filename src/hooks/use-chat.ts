import { useCallback, useRef, useState } from "react";
import {
  editMessage as editMessageApi,
  getSessionMessages,
  regenerateSession,
  streamChat,
  type AgentError,
  type Attachment,
  type Citation,
  type StoredMessage,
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
  citations: Citation[];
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
    case "citations":
      return { ...m, citations: e.citations };
    case "error":
      return { ...m, error: e.error, streaming: false };
    case "done":
      return { ...m, streaming: false };
    default:
      return m;
  }
}

function toUIMessage(m: StoredMessage): UIMessage {
  return {
    id: m.id,
    role: m.role === "assistant" ? "assistant" : "user",
    text: m.content,
    tools: [],
    attachments: m.attachments ?? [],
    citations: m.citations ?? [],
    streaming: false,
  };
}

export function useChat() {
  const [messages, setMessages] = useState<UIMessage[]>([]);
  const [status, setStatus] = useState<"idle" | "streaming">("idle");
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<AgentError | undefined>();
  // `activeRef` mirrors `activeSessionID` for synchronous reads (routing/streaming
  // decisions can't wait for a state flush).
  const [activeSessionID, setActiveState] = useState<string | undefined>();
  const activeRef = useRef<string | undefined>(undefined);
  const lastUserRef = useRef<string>("");
  const abortRef = useRef<AbortController | null>(null);

  const setActive = useCallback((id: string | undefined) => {
    activeRef.current = id;
    setActiveState(id);
  }, []);

  const run = useCallback(async (text: string, sessionID: string) => {
    lastUserRef.current = text;
    const assistantId = crypto.randomUUID();
    setMessages((prev) => [
      ...prev,
      { id: crypto.randomUUID(), role: "user", text, tools: [], attachments: [], citations: [], streaming: false },
      { id: assistantId, role: "assistant", text: "", tools: [], attachments: [], citations: [], streaming: true },
    ]);
    setStatus("streaming");

    const ac = new AbortController();
    abortRef.current = ac;

    await streamChat(
      { message: text, sessionID },
      (e) => {
        if (e.type === "session") {
          setActive(e.sessionID);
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
  }, [setActive]);

  // Generate the id up front so callers can route to /c/<id> immediately; the
  // server upserts a session with this id. Returns the id.
  const send = useCallback(
    (text: string): string | undefined => {
      const trimmed = text.trim();
      if (!trimmed || status === "streaming") return activeRef.current;
      const id = activeRef.current ?? crypto.randomUUID();
      setActive(id);
      setLoadError(undefined);
      void run(trimmed, id);
      return id;
    },
    [run, status, setActive],
  );

  // Load an existing conversation from the DB. No-op if it's already the active
  // session (e.g. the one we just started streaming) so we never clobber it.
  const openSession = useCallback(
    async (id: string) => {
      if (id === activeRef.current) return;
      abortRef.current?.abort();
      setActive(id);
      setStatus("idle");
      setLoading(true);
      setLoadError(undefined);
      const { data, error } = await getSessionMessages(id);
      if (error) {
        setMessages([]);
        setLoadError(error);
      } else {
        setMessages((data ?? []).map(toUIMessage));
      }
      setLoading(false);
    },
    [setActive],
  );

  const newChat = useCallback(() => {
    abortRef.current?.abort();
    setActive(undefined);
    setMessages([]);
    setLoadError(undefined);
    setStatus("idle");
    setLoading(false);
    lastUserRef.current = "";
  }, [setActive]);

  const retry = useCallback(() => {
    if (!lastUserRef.current || status === "streaming") return;
    setMessages((prev) => {
      const next = [...prev];
      while (next.length && next[next.length - 1].role === "assistant") next.pop();
      if (next.length && next[next.length - 1].role === "user") next.pop();
      return next;
    });
    void run(lastUserRef.current, activeRef.current ?? crypto.randomUUID());
  }, [run, status]);

  // Regenerate the last assistant reply in place: drop it, ask the server to
  // re-run the model over the same history (it deletes+re-answers server-side
  // too), and stream the new answer into a fresh placeholder. Unlike retry(),
  // this never re-sends the user's message — only /chat does that.
  const regenerate = useCallback(async () => {
    const sessionID = activeRef.current;
    if (!sessionID || status === "streaming") return;

    const assistantId = crypto.randomUUID();
    setMessages((prev) => {
      const next = [...prev];
      if (next.length && next[next.length - 1].role === "assistant") next.pop();
      return [
        ...next,
        { id: assistantId, role: "assistant", text: "", tools: [], attachments: [], citations: [], streaming: true },
      ];
    });
    setStatus("streaming");

    const ac = new AbortController();
    abortRef.current = ac;

    await regenerateSession(
      sessionID,
      (e) => {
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
  }, [status]);

  // Edit a past user message: truncate the local thread at that point (mirrors
  // the server discarding the edited message + everything after it), then
  // stream the new reply into a fresh placeholder — same model as regenerate().
  const editMessage = useCallback(
    async (messageId: string, content: string) => {
      const sessionID = activeRef.current;
      const trimmed = content.trim();
      if (!sessionID || !trimmed || status === "streaming") return;

      lastUserRef.current = trimmed;
      const assistantId = crypto.randomUUID();
      setMessages((prev) => {
        const idx = prev.findIndex((m) => m.id === messageId);
        if (idx === -1) return prev;
        return [
          ...prev.slice(0, idx),
          { id: crypto.randomUUID(), role: "user", text: trimmed, tools: [], attachments: [], citations: [], streaming: false },
          { id: assistantId, role: "assistant", text: "", tools: [], attachments: [], citations: [], streaming: true },
        ];
      });
      setStatus("streaming");

      const ac = new AbortController();
      abortRef.current = ac;

      await editMessageApi(
        sessionID,
        messageId,
        trimmed,
        (e) => {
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
    },
    [status],
  );

  const stop = useCallback(() => abortRef.current?.abort(), []);

  return {
    messages,
    status,
    loading,
    loadError,
    send,
    openSession,
    newChat,
    retry,
    regenerate,
    editMessage,
    stop,
    sessionID: activeSessionID,
  };
}
