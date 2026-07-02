import type { Tool } from "./tool";
import { RecallTool } from "./recall";
import { SearchTool } from "./search";
import { FrameTool } from "./frame";
import { TaskTool } from "./task";

export namespace Registry {
  const tools: Tool.Info[] = [RecallTool, SearchTool, FrameTool, TaskTool];

  export function all(): Tool.Info[] {
    return tools;
  }

  export function get(id: string): Tool.Info | undefined {
    return tools.find((t) => t.id === id);
  }
}
