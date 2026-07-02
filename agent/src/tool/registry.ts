import type { Tool } from "./tool";
import { RecallTool } from "./recall";
import { SearchTool } from "./search";
import { FrameTool } from "./frame";

export namespace Registry {
  const tools: Tool.Info[] = [RecallTool, SearchTool, FrameTool];

  export function all(): Tool.Info[] {
    return tools;
  }

  export function get(id: string): Tool.Info | undefined {
    return tools.find((t) => t.id === id);
  }
}
