import { Config } from "../config";
import type { Message } from "./message";

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export function messageTokens(messages: Message[]): number {
  return estimateTokens(JSON.stringify(messages));
}

export function usable(): number {
  return Config.contextWindow - Config.compactionBuffer;
}

export function isOverflow(messages: Message[]): boolean {
  return messageTokens(messages) >= usable();
}

export function windowMessages(messages: Message[], budget = usable()): Message[] {
  const kept: Message[] = [];
  let total = 0;
  for (let i = messages.length - 1; i >= 0; i--) {
    const cost = estimateTokens(messages[i].content) + 8;
    if (total + cost > budget && kept.length > 0) break;
    kept.push(messages[i]);
    total += cost;
  }
  return kept.reverse();
}
