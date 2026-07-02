import { Database } from "bun:sqlite";
import type { Message } from "./message";

export interface Session {
  id: string;
  parentID?: string;
  title?: string;
  createdAt: number;
}

export interface Store {
  createSession(input: { parentID?: string; title?: string }): Session;
  getSession(id: string): Session | undefined;
  append(message: Message): void;
  messages(sessionID: string): Message[];
}

export function createStore(path = process.env.AGENT_DB ?? "agent.db"): Store {
  const db = new Database(path);
  db.exec("PRAGMA journal_mode = WAL");
  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id         TEXT PRIMARY KEY,
      parent_id  TEXT,
      title      TEXT,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS messages (
      id           TEXT PRIMARY KEY,
      session_id   TEXT NOT NULL,
      role         TEXT NOT NULL,
      content      TEXT NOT NULL,
      tool_call_id TEXT,
      created_at   INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_messages_session
      ON messages (session_id, created_at);
  `);

  return {
    createSession(input) {
      const session: Session = {
        id: crypto.randomUUID(),
        parentID: input.parentID,
        title: input.title,
        createdAt: Date.now(),
      };
      db.query(
        "INSERT INTO sessions (id, parent_id, title, created_at) VALUES (?, ?, ?, ?)",
      ).run(session.id, session.parentID ?? null, session.title ?? null, session.createdAt);
      return session;
    },

    getSession(id) {
      const row = db
        .query("SELECT id, parent_id, title, created_at FROM sessions WHERE id = ?")
        .get(id) as any;
      if (!row) return undefined;
      return {
        id: row.id,
        parentID: row.parent_id ?? undefined,
        title: row.title ?? undefined,
        createdAt: row.created_at,
      };
    },

    append(message) {
      db.query(
        `INSERT INTO messages (id, session_id, role, content, tool_call_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      ).run(
        message.id,
        message.sessionID,
        message.role,
        message.content,
        message.toolCallID ?? null,
        message.createdAt,
      );
    },

    messages(sessionID) {
      const rows = db
        .query(
          `SELECT id, session_id, role, content, tool_call_id, created_at
           FROM messages WHERE session_id = ? ORDER BY created_at ASC`,
        )
        .all(sessionID) as any[];
      return rows.map((r) => ({
        id: r.id,
        sessionID: r.session_id,
        role: r.role,
        content: r.content,
        toolCallID: r.tool_call_id ?? undefined,
        createdAt: r.created_at,
      }));
    },
  };
}

export const store: Store = createStore();
