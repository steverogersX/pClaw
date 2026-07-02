import { streamText, tool, type LanguageModelV1 } from "ai";
import { primaryModel, fallbackModel } from "../provider/llm";
import { Registry } from "../tool/registry";
import { truncate } from "../tool/truncate";
import type { Tool } from "../tool/tool";
import type { Message } from "./message";
import { fromError, type AgentError } from "./error";
import SYSTEM from "../agent/prompt/memory.txt";

export type StreamEvent =
  | { type: "text"; delta: string }
  | { type: "tool-start"; tool: string; args: unknown }
  | { type: "tool-result"; tool: string; title: string }
  | { type: "attachment"; attachment: Tool.Attachment }
  | { type: "notice"; message: string }
  | { type: "error"; error: AgentError }
  | { type: "done"; answer: string; sources: unknown[] };

export interface ChatResult {
  answer: string;
  attachments: Tool.Attachment[];
  sources: unknown[];
  error?: AgentError;
}

export async function chat(input: {
  sessionID: string;
  messages: Message[];
  tools?: Tool.Info[];
  emit?: (e: StreamEvent) => void | Promise<void>;
}): Promise<ChatResult> {
  const emit = input.emit ?? (() => {});
  const attachments: Tool.Attachment[] = [];
  const sources: unknown[] = [];
  const abort = new AbortController();

  const tools = Object.fromEntries(
    (input.tools ?? Registry.all()).map((t) => [
      t.id,
      tool({
        description: t.description,
        parameters: t.parameters,
        execute: async (args: unknown) => {
          try {
            const res = await t.execute(args as never, {
              sessionID: input.sessionID,
              messageID: crypto.randomUUID(),
              abort: abort.signal,
              metadata: () => {},
            });
            sources.push({ tool: t.id, title: res.title, metadata: res.metadata });
            await emit({ type: "tool-result", tool: t.id, title: res.title });
            for (const a of res.attachments ?? []) {
              attachments.push(a);
              await emit({ type: "attachment", attachment: a });
            }
            return truncate(res.output);
          } catch (err) {
            return `ERROR from ${t.id}: ${
              err instanceof Error ? err.message : String(err)
            }. Do not retry the same call; answer with what you have or try a different tool.`;
          }
        },
      }),
    ]),
  );

  const system = `${SYSTEM}\n\nThe current time is ${new Date().toISOString()}. Only ever call the tools listed above — never invent helper tools like now() or timedelta().`;
  const messages = input.messages
    .filter((m) => m.role === "user" || m.role === "assistant")
    .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));

  const runStream = async (
    model: LanguageModelV1,
  ): Promise<{ answer: string; error?: AgentError; produced: boolean }> => {
    const result = streamText({
      model,
      system,
      messages,
      tools,
      maxSteps: 6,
      maxRetries: 2,
      abortSignal: abort.signal,
    });
    let answer = "";
    let error: AgentError | undefined;
    let produced = false;
    try {
      for await (const part of result.fullStream) {
        switch (part.type) {
          case "text-delta":
            produced = true;
            answer += part.textDelta;
            await emit({ type: "text", delta: part.textDelta });
            break;
          case "tool-call":
            produced = true;
            await emit({ type: "tool-start", tool: part.toolName, args: part.args });
            break;
          case "error":
            error = fromError(part.error);
            break;
        }
      }
    } catch (err) {
      error = fromError(err);
    }
    return { answer, error, produced };
  };

  let { answer, error, produced } = await runStream(primaryModel());

  // Fall back to Mistral only if the primary failed transiently before emitting
  // anything — so we never duplicate a partial stream.
  const fb = fallbackModel();
  if (error && error.isRetryable && !produced && fb) {
    attachments.length = 0;
    sources.length = 0;
    await emit({ type: "notice", message: "Primary model unavailable — falling back to Mistral." });
    ({ answer, error, produced } = await runStream(fb));
  }

  if (error) await emit({ type: "error", error });
  else await emit({ type: "done", answer, sources });

  return { answer, attachments, sources, error };
}
