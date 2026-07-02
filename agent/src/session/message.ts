import type { Tool } from "../tool/tool";
import type { Citation } from "./citation";

export type Role = "user" | "assistant" | "tool";

export interface Message {
  id: string;
  sessionID: string;
  role: Role;
  content: string;
  toolCallID?: string;
  createdAt: number;
  attachments?: Tool.Attachment[];
  citations?: Citation[];
}
