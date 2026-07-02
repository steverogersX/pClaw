import { streamText, tool, type LanguageModelV1 } from "ai";
import { primaryModel, fallbackModel } from "../provider/llm";
import { Registry } from "../tool/registry";
import { truncate } from "../tool/truncate";
import type { Tool } from "../tool/tool";
import type { Message } from "./message";
import type { Citation } from "./citation";
import { fromError, type AgentError } from "./error";
import SYSTEM from "../agent/prompt/memory.txt";

export type StreamEvent =
  | { type: "text"; delta: string }
  | { type: "tool-start"; tool: string; args: unknown }
  | { type: "tool-result"; tool: string; title: string }
  | { type: "attachment"; attachment: Tool.Attachment }
  | { type: "citations"; citations: Citation[] }
  | { type: "notice"; message: string }
  | { type: "error"; error: AgentError }
  | { type: "done"; answer: string; sources: unknown[] };

export interface ChatResult {
  answer: string;
  attachments: Tool.Attachment[];
  citations: Citation[];
  sources: unknown[];
  error?: AgentError;
}

interface SearchResultItem {
  type?: string;
  text?: string;
  app?: string;
  frame_id?: number;
  timestamp?: string;
  browser_url?: string;
}

export async function chat(input: {
  sessionID: string;
  messages: Message[];
  tools?: Tool.Info[];
  emit?: (e: StreamEvent) => void | Promise<void>;
  /** Aborts the model call and tool executions when the client disconnects
   * (e.g. the Stop button, which closes the fetch). */
  signal?: AbortSignal;
}): Promise<ChatResult> {
  const emit = input.emit ?? (() => {});
  const attachments: Tool.Attachment[] = [];
  const sources: unknown[] = [];
  const citations: Citation[] = [];
  const abort = new AbortController();
  if (input.signal) {
    if (input.signal.aborted) abort.abort();
    else input.signal.addEventListener("abort", () => abort.abort(), { once: true });
  }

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

            // Number keyword_search results globally across the whole answer so
            // the model can cite them as [n](#cite-n) — the numbers are assigned
            // here (deterministically, from real tool output), not by the model.
            if (t.id === "keyword_search") {
              let items: SearchResultItem[];
              try {
                items = JSON.parse(res.output);
              } catch {
                return truncate(res.output);
              }
              const withCite = items.map((it) => {
                const n = citations.length + 1;
                citations.push({
                  n,
                  app: it.app,
                  text: it.text ?? "",
                  frameId: it.frame_id,
                  timestamp: it.timestamp,
                  sourceUrl: it.browser_url,
                });
                return { ...it, cite: n };
              });
              await emit({ type: "citations", citations: [...citations] });
              return truncate(JSON.stringify(withCite));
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
    citations.length = 0;
    await emit({ type: "notice", message: "Primary model unavailable — falling back to Mistral." });
    ({ answer, error, produced } = await runStream(fb));
  }

  // A user-initiated stop isn't a failure — keep whatever streamed and end
  // cleanly, same as a normal completion, just cut short.
  if (error?.name === "AbortedError") error = undefined;

  if (error) await emit({ type: "error", error });
  else await emit({ type: "done", answer, sources });

  return { answer, attachments, citations, sources, error };
}
