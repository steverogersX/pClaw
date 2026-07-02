import { z } from "zod";
import { Tool } from "./tool";
import { Config } from "../config";
import { fetchWithTimeout } from "./http";
import DESCRIPTION from "./frame.txt";

export const FrameTool = Tool.define({
  id: "get_frame",
  description: DESCRIPTION,
  parameters: z.object({
    frame_id: z.number().int(),
  }),
  async execute(args, ctx) {
    const res = await fetchWithTimeout(`${Config.screenpipeUrl}/frames/${args.frame_id}`, {
      headers: { authorization: `Bearer ${Config.screenpipeApiKey}` },
      signal: ctx.abort,
    });
    if (!res.ok) {
      throw new Error(`frame ${args.frame_id} not found (${res.status})`);
    }
    const mime = res.headers.get("content-type") ?? "image/jpeg";
    const data = Buffer.from(await res.arrayBuffer()).toString("base64");
    return {
      title: `frame ${args.frame_id}`,
      metadata: { frameId: args.frame_id, mime },
      output: `Screenshot for frame ${args.frame_id} attached.`,
      attachments: [{ kind: "image", frameId: args.frame_id, mime, data }],
    };
  },
});
