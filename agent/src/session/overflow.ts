import { Config } from "../config";
import type { Message } from "./message";

export function estimateTokens(messages: Message[]): number {
  return Math.ceil(JSON.stringify(messages).length / 4);
}

export function usable(): number {
  return Config.contextWindow - Config.compactionBuffer;
}

export function isOverflow(messages: Message[]): boolean {
  return estimateTokens(messages) >= usable();
}
