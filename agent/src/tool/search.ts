import { z } from "zod";
import { Tool } from "./tool";
import { Config } from "../config";
import { fetchWithTimeout } from "./http";
import DESCRIPTION from "./search.txt";

export const SearchTool = Tool.define({
  id: "keyword_search",
  description: DESCRIPTION,
  parameters: z.object({
    q: z.string().default(""),
    content_type: z.enum(["all", "ocr", "audio", "ui"]).default("all"),
    app_name: z.string().optional(),
    start_time: z.string().optional(),
    end_time: z.string().optional(),
    limit: z.number().int().min(1).max(100).default(20),
  }),
  async execute(args, ctx) {
    const params: Record<string, unknown> = { ...args };
    // An empty query over all content full-scans the DB and times out (~30s).
    // Bound it to a recent window so it uses the timestamp index and stays fast.
    if (!args.q && !args.start_time) {
      params.start_time = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    }
    const url = new URL(`${Config.screenpipeUrl}/search`);
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== "") url.searchParams.set(k, String(v));
    }
    const res = await fetchWithTimeout(url, {
      headers: { authorization: `Bearer ${Config.screenpipeApiKey}` },
      signal: ctx.abort,
    });
    if (!res.ok) throw new Error(`screenpipe search failed (${res.status})`);
    const body = await res.json();
    const data: any[] = body.data ?? [];
    return {
      title: args.q || "recent activity",
      metadata: { total: body.pagination?.total, count: data.length },
      output: JSON.stringify(
        data.map((it) => ({
          type: it.type,
          text: it.content?.text ?? it.content?.transcription,
          app: it.content?.app_name,
          frame_id: it.content?.frame_id,
          timestamp: it.content?.timestamp,
          browser_url: it.content?.browser_url,
        })),
      ),
    };
  },
});
