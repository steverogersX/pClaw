import type { Tool } from "../tool/tool";
import type { Message } from "./message";

export interface ChatInput {
  sessionID: string;
  messages: Message[];
  tools: Tool.Info[];
}

export interface ChatResult {
  answer: string;
  attachments: Tool.Attachment[];
  sources: unknown[];
}

export async function chat(_input: ChatInput): Promise<ChatResult> {
  throw new Error("llm loop not implemented");
}
