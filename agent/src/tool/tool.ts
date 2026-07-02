import type { z } from "zod";

export namespace Tool {
  export type Metadata = Record<string, unknown>;

  export interface Attachment {
    kind: "image" | "video" | "text";
    caption?: string;
    url?: string;
    data?: string;
    mime?: string;
    frameId?: number;
    timestamp?: string;
    /** App/window that produced this capture (e.g. "Google Chrome", "Slack"). */
    appName?: string;
    /** Page URL when the capture is from a browser tab — used to resolve a favicon. */
    sourceUrl?: string;
  }

  export interface Context<M extends Metadata = Metadata> {
    sessionID: string;
    messageID: string;
    abort: AbortSignal;
    metadata(input: { title?: string; metadata?: M }): void;
  }

  export interface Result<M extends Metadata = Metadata> {
    title: string;
    metadata: M;
    output: string;
    attachments?: Attachment[];
  }

  export interface Info<
    P extends z.ZodType = z.ZodType,
    M extends Metadata = Metadata,
  > {
    id: string;
    description: string;
    parameters: P;
    execute(args: z.infer<P>, ctx: Context<M>): Promise<Result<M>>;
  }

  export function define<P extends z.ZodType, M extends Metadata = Metadata>(
    info: Info<P, M>,
  ): Info<P, M> {
    return info;
  }
}
