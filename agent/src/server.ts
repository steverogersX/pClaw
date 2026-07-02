import { Hono } from "hono";
import { ok } from "./schema";

export const app = new Hono();

app.get("/health", (c) => c.json(ok({ ok: true })));

app.post("/chat", (c) => {
  throw new Error("chat endpoint not implemented");
});
