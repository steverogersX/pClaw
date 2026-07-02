import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";

export const sessions = sqliteTable("sessions", {
  id: text("id").primaryKey(),
  parentId: text("parent_id"),
  title: text("title"),
  createdAt: integer("created_at").notNull(),
});

export const messages = sqliteTable(
  "messages",
  {
    id: text("id").primaryKey(),
    sessionId: text("session_id").notNull(),
    role: text("role").notNull(),
    content: text("content").notNull(),
    toolCallId: text("tool_call_id"),
    createdAt: integer("created_at").notNull(),
    // JSON-serialized Tool.Attachment[]
    attachments: text("attachments"),
    // JSON-serialized Citation[]
    citations: text("citations"),
  },
  (t) => [index("idx_messages_session").on(t.sessionId, t.createdAt)],
);
