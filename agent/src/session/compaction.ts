import type { Message } from "./message";

export interface Compaction {
  summary: string;
  keep: Message[];
}

export async function compact(_messages: Message[]): Promise<Compaction> {
  throw new Error("compaction not implemented");
}
