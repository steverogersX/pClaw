import { Database } from "bun:sqlite";
import { drizzle, type BunSQLiteDatabase } from "drizzle-orm/bun-sqlite";
import { and, asc, eq, gte, sql } from "drizzle-orm";
import { sessions, messages } from "./schema";
import type { Message } from "./message";

export interface Session {
  id: string;
  parentID?: string;
  title?: string;
  createdAt: number;
}

export interface SessionSummary {
  id: string;
  title: string;
  updatedAt: number;
  messageCount: number;
}

export interface Store {
  createSession(input: { id?: string; parentID?: string; title?: string }): Session;
  getSession(id: string): Session | undefined;
  listSessions(opts?: { limit?: number; offset?: number }): SessionSummary[];
  renameSession(id: string, title: string): void;
  deleteSession(id: string): void;
  append(message: Message): void;
  deleteMessage(id: string): void;
  deleteMessagesFrom(id: string): void;
  messages(sessionID: string): Message[];
}

function bootstrap(db: BunSQLiteDatabase) {
  // Idempotent schema creation keeps the store zero-config on first run. Shape
  // mirrors ./schema.ts (the source of truth for Drizzle's typed queries).
  db.run(sql`PRAGMA journal_mode = WAL`);
  db.run(sql`
    CREATE TABLE IF NOT EXISTS sessions (
      id         TEXT PRIMARY KEY,
      parent_id  TEXT,
      title      TEXT,
      created_at INTEGER NOT NULL
    )`);
  db.run(sql`
    CREATE TABLE IF NOT EXISTS messages (
      id           TEXT PRIMARY KEY,
      session_id   TEXT NOT NULL,
      role         TEXT NOT NULL,
      content      TEXT NOT NULL,
      tool_call_id TEXT,
      created_at   INTEGER NOT NULL,
      attachments  TEXT,
      citations    TEXT
    )`);
  db.run(sql`
    CREATE INDEX IF NOT EXISTS idx_messages_session ON messages (session_id, created_at)`);

  // Migration for databases created before these columns existed.
  const cols = db.all<{ name: string }>(sql`PRAGMA table_info(messages)`);
  const names = new Set(cols.map((c) => c.name));
  if (!names.has("attachments")) {
    db.run(sql`ALTER TABLE messages ADD COLUMN attachments TEXT`);
  }
  if (!names.has("citations")) {
    db.run(sql`ALTER TABLE messages ADD COLUMN citations TEXT`);
  }
}

export function createStore(path = process.env.AGENT_DB ?? "agent.db"): Store {
  const db = drizzle(new Database(path));
  bootstrap(db);

  return {
    createSession(input) {
      const session: Session = {
        id: input.id ?? crypto.randomUUID(),
        parentID: input.parentID,
        title: input.title,
        createdAt: Date.now(),
      };
      db.insert(sessions)
        .values({
          id: session.id,
          parentId: session.parentID ?? null,
          title: session.title ?? null,
          createdAt: session.createdAt,
        })
        .run();
      return session;
    },

    getSession(id) {
      const row = db.select().from(sessions).where(eq(sessions.id, id)).get();
      if (!row) return undefined;
      return {
        id: row.id,
        parentID: row.parentId ?? undefined,
        title: row.title ?? undefined,
        createdAt: row.createdAt,
      };
    },

    listSessions(opts) {
      const limit = Math.min(Math.max(opts?.limit ?? 20, 1), 100);
      const offset = Math.max(opts?.offset ?? 0, 0);
      // Derive a title from the first user message (sessions carry no explicit
      // title yet) and sort by most-recent activity. Empty sessions are hidden.
      // NOTE: the outer table is referenced literally as `sessions.id` inside the
      // correlated subqueries — interpolating ${sessions.id} emits a bare "id"
      // that SQLite resolves against the inner `messages` table instead.
      const firstUser = sql<string | null>`(
        SELECT m.content FROM messages m
         WHERE m.session_id = sessions.id AND m.role = 'user'
         ORDER BY m.created_at ASC LIMIT 1)`;
      const lastAt = sql<number | null>`(
        SELECT MAX(m.created_at) FROM messages m WHERE m.session_id = sessions.id)`;
      const msgCount = sql<number>`(
        SELECT COUNT(*) FROM messages m WHERE m.session_id = sessions.id)`;

      // Filter empty sessions in SQL (not JS) so LIMIT/OFFSET paginate the real
      // result set — otherwise pages would be short after dropping empties.
      const rows = db
        .select({
          id: sessions.id,
          title: sessions.title,
          createdAt: sessions.createdAt,
          firstUser,
          lastAt,
          msgCount,
        })
        .from(sessions)
        .where(sql`(SELECT COUNT(*) FROM messages m WHERE m.session_id = sessions.id) > 0`)
        .orderBy(sql`COALESCE(${lastAt}, sessions.created_at) DESC`)
        .limit(limit)
        .offset(offset)
        .all();

      return rows.map((r) => ({
        id: r.id,
        title: String(r.title ?? r.firstUser ?? "New chat").slice(0, 80),
        updatedAt: r.lastAt ?? r.createdAt,
        messageCount: Number(r.msgCount),
      }));
    },

    renameSession(id, title) {
      db.update(sessions).set({ title }).where(eq(sessions.id, id)).run();
    },

    deleteSession(id) {
      db.delete(messages).where(eq(messages.sessionId, id)).run();
      db.delete(sessions).where(eq(sessions.id, id)).run();
    },

    append(message) {
      db.insert(messages)
        .values({
          id: message.id,
          sessionId: message.sessionID,
          role: message.role,
          content: message.content,
          toolCallId: message.toolCallID ?? null,
          createdAt: message.createdAt,
          attachments:
            message.attachments && message.attachments.length > 0
              ? JSON.stringify(message.attachments)
              : null,
          citations:
            message.citations && message.citations.length > 0
              ? JSON.stringify(message.citations)
              : null,
        })
        .run();
    },

    deleteMessage(id) {
      db.delete(messages).where(eq(messages.id, id)).run();
    },

    deleteMessagesFrom(id) {
      const target = db
        .select({ sessionId: messages.sessionId, createdAt: messages.createdAt })
        .from(messages)
        .where(eq(messages.id, id))
        .get();
      if (!target) return;
      db.delete(messages)
        .where(
          and(
            eq(messages.sessionId, target.sessionId),
            gte(messages.createdAt, target.createdAt),
          ),
        )
        .run();
    },

    messages(sessionID) {
      const rows = db
        .select()
        .from(messages)
        .where(eq(messages.sessionId, sessionID))
        .orderBy(asc(messages.createdAt))
        .all();
      return rows.map((r) => ({
        id: r.id,
        sessionID: r.sessionId,
        role: r.role as Message["role"],
        content: r.content,
        toolCallID: r.toolCallId ?? undefined,
        createdAt: r.createdAt,
        attachments: r.attachments ? JSON.parse(r.attachments) : undefined,
        citations: r.citations ? JSON.parse(r.citations) : undefined,
      }));
    },
  };
}

export const store: Store = createStore();
