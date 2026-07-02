import type { Tool } from "../tool/tool";

export type Role = "user" | "assistant" | "tool";

export interface Message {
  id: string;
  sessionID: string;
  role: Role;
  content: string;
  toolCallID?: string;
  createdAt: number;
  attachments?: Tool.Attachment[];
}
