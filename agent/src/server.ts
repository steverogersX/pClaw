import { Hono } from "hono";
import { cors } from "hono/cors";
import { streamSSE } from "hono/streaming";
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

app.use("*", cors());

app.onError((err, c) =>
  c.json(fail(err instanceof Error ? err.message : String(err)), 500),
);

app.get("/health", (c) => c.json(ok({ ok: true })));

app.post("/chat", async (c) => {
  const parsed = ChatRequest.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) {
    return c.json(fail(parsed.error.issues[0]?.message ?? "invalid request"), 422);
  }
  const { message, sessionID } = parsed.data;

  const session =
    (sessionID ? store.getSession(sessionID) : undefined) ??
    store.createSession({});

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

    const result = await chat({
      sessionID: session.id,
      messages: history,
      emit: (e) => stream.writeSSE({ event: e.type, data: JSON.stringify(e) }),
    });

    store.append({
      id: crypto.randomUUID(),
      sessionID: session.id,
      role: "assistant",
      content: result.error
        ? `[${result.error.name}] ${result.error.message}`
        : result.answer,
      createdAt: Date.now(),
    });
  });
});
