import { z } from "zod";
import { Tool } from "./tool";
import DESCRIPTION from "./task.txt";

export const TaskTool = Tool.define({
  id: "task",
  description: DESCRIPTION,
  parameters: z.object({
    description: z.string().min(1).max(80),
    prompt: z.string().min(1),
    subagent_type: z.string().default("default"),
  }),
  async execute(args, ctx) {
    const { store } = await import("../session/store");
    const { chat } = await import("../session/llm");
    const { Registry } = await import("./registry");

    const child = store.createSession({
      parentID: ctx.sessionID,
      title: args.description,
    });
    store.append({
      id: crypto.randomUUID(),
      sessionID: child.id,
      role: "user",
      content: args.prompt,
      createdAt: Date.now(),
    });

    const childTools = Registry.all().filter((t) => t.id !== "task");
    const result = await chat({
      sessionID: child.id,
      messages: store.messages(child.id),
      tools: childTools,
    });

    store.append({
      id: crypto.randomUUID(),
      sessionID: child.id,
      role: "assistant",
      content: result.answer,
      createdAt: Date.now(),
    });

    return {
      title: args.description,
      metadata: { childSessionID: child.id, subagent: args.subagent_type },
      output: result.answer,
      attachments: result.attachments,
    };
  },
});
