import { z } from "zod";
import { Tool } from "./tool";
import { Config } from "../config";
import { fetchWithTimeout } from "./http";
import DESCRIPTION from "./recall.txt";

export const RecallTool = Tool.define({
  id: "semantic_recall",
  description: DESCRIPTION,
  parameters: z.object({
    query: z.string().min(1).max(2000),
    top_k: z.number().int().min(1).max(50).default(10),
    mode: z.enum(["chunks", "summaries"]).default("chunks"),
  }),
  async execute(args, ctx) {
    const res = await fetchWithTimeout(`${Config.bridgeUrl}/recall`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(args),
      signal: ctx.abort,
    });
    const body = await res.json();
    if (!res.ok || !body.success) {
      throw new Error(body?.error?.message ?? `recall failed (${res.status})`);
    }
    const results: any[] = body.data?.results ?? [];
    return {
      title: args.query,
      metadata: { count: results.length },
      output: JSON.stringify(
        results.map((r) => ({ text: r.text, source: r.source })),
      ),
    };
  },
});
