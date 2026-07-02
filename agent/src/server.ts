import { Hono } from "hono";
import { cors } from "hono/cors";
import { streamSSE, type SSEStreamingApi } from "hono/streaming";
import { z } from "zod";
import { ok, fail } from "./schema";
import { store } from "./session/store";
import { windowMessages } from "./session/overflow";
import { chat } from "./session/llm";

const ChatRequest = z.object({
  message: z.string().min(1).max(8000),
  sessionID: z.string().optional(),
});

export const app = new Hono();

// Shared by /chat, /sessions/:id/regenerate, and message edit: run the model
// over `history`, stream events out, then persist the reply. `signal` is the
// request's own AbortSignal — it fires when the client disconnects (e.g. the
// Stop button), which cancels the in-flight model/tool calls instead of
// letting them run to completion after nobody is listening.
async function runAndPersist(
  stream: SSEStreamingApi,
  sessionID: string,
  history: ReturnType<typeof windowMessages>,
  signal: AbortSignal,
) {
  const result = await chat({
    sessionID,
    messages: history,
    emit: (e) => stream.writeSSE({ event: e.type, data: JSON.stringify(e) }),
    signal,
  });

  // Nothing to save if the client stopped before any text/attachment arrived.
  if (!result.answer && !result.attachments.length && !result.error) return;

  store.append({
    id: crypto.randomUUID(),
    sessionID,
    role: "assistant",
    content: result.error
      ? `[${result.error.name}] ${result.error.message}`
      : result.answer,
    createdAt: Date.now(),
    attachments: result.attachments,
    citations: result.citations,
  });
}

app.use("*", cors());

app.onError((err, c) =>
  c.json(fail(err instanceof Error ? err.message : String(err)), 500),
);

app.get("/health", (c) => c.json(ok({ ok: true })));

app.get("/sessions", (c) => {
  const limit = Math.min(Math.max(Number(c.req.query("limit")) || 20, 1), 100);
  const offset = Math.max(Number(c.req.query("offset")) || 0, 0);
  const items = store.listSessions({ limit, offset });
  // Full page ⇒ there may be more; short page ⇒ end of the list.
  const nextOffset = items.length === limit ? offset + limit : null;
  return c.json(ok({ items, nextOffset }));
});

app.get("/sessions/:id/messages", (c) => {
  const id = c.req.param("id");
  if (!store.getSession(id)) return c.json(fail("session not found"), 404);
  return c.json(ok(store.messages(id)));
});

const RenameRequest = z.object({ title: z.string().trim().min(1).max(200) });

app.patch("/sessions/:id", async (c) => {
  const id = c.req.param("id");
  if (!store.getSession(id)) return c.json(fail("session not found"), 404);
  const parsed = RenameRequest.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) {
    return c.json(fail(parsed.error.issues[0]?.message ?? "invalid request"), 422);
  }
  store.renameSession(id, parsed.data.title);
  return c.json(ok({ id, title: parsed.data.title }));
});

app.delete("/sessions/:id", (c) => {
  store.deleteSession(c.req.param("id"));
  return c.json(ok({ deleted: true }));
});

app.post("/chat", async (c) => {
  const parsed = ChatRequest.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) {
    return c.json(fail(parsed.error.issues[0]?.message ?? "invalid request"), 422);
  }
  const { message, sessionID } = parsed.data;

  // Honor a client-supplied id (so the UI can route to /c/<id> immediately);
  // create the row with that id the first time we see it.
  const session =
    (sessionID ? store.getSession(sessionID) : undefined) ??
    store.createSession({ id: sessionID });

  store.append({
    id: crypto.randomUUID(),
    sessionID: session.id,
    role: "user",
    content: message,
    createdAt: Date.now(),
  });

  const history = windowMessages(store.messages(session.id));

  return streamSSE(c, async (stream) => {
    await stream.writeSSE({
      event: "session",
      data: JSON.stringify({ sessionID: session.id }),
    });
    await runAndPersist(stream, session.id, history, c.req.raw.signal);
  });
});

app.post("/sessions/:id/regenerate", (c) => {
  const id = c.req.param("id");
  if (!store.getSession(id)) return c.json(fail("session not found"), 404);

  const all = store.messages(id);
  const last = all[all.length - 1];
  if (!last || last.role !== "assistant") {
    return c.json(fail("nothing to regenerate — the last message isn't a reply"), 422);
  }
  store.deleteMessage(last.id);

  const history = windowMessages(store.messages(id));
  return streamSSE(c, (stream) => runAndPersist(stream, id, history, c.req.raw.signal));
});

const EditRequest = z.object({ content: z.string().min(1).max(8000) });

app.post("/sessions/:id/messages/:messageId/edit", async (c) => {
  const id = c.req.param("id");
  const messageId = c.req.param("messageId");
  if (!store.getSession(id)) return c.json(fail("session not found"), 404);

  const parsed = EditRequest.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) {
    return c.json(fail(parsed.error.issues[0]?.message ?? "invalid request"), 422);
  }

  const target = store.messages(id).find((m) => m.id === messageId);
  if (!target || target.role !== "user") {
    return c.json(fail("message not found or not editable"), 422);
  }

  // Editing a user message discards it and everything after (no branching
  // yet), then replays from a fresh copy of it — same as ChatGPT's edit.
  store.deleteMessagesFrom(messageId);
  store.append({
    id: crypto.randomUUID(),
    sessionID: id,
    role: "user",
    content: parsed.data.content,
    createdAt: Date.now(),
  });

  const history = windowMessages(store.messages(id));
  return streamSSE(c, (stream) => runAndPersist(stream, id, history, c.req.raw.signal));
});
