import { AlertTriangle, Check, Loader2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useChatContext } from "@/components/chat/chat-provider";
import type { ToolCall, UIMessage } from "@/hooks/use-chat";
import type { AgentError, Attachment } from "@/lib/agent";
import { cn } from "@/lib/utils";

export function ChatThread() {
  const { messages, retry } = useChatContext();
  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-8">
      {messages.map((m) =>
        m.role === "user" ? (
          <UserMessage key={m.id} message={m} />
        ) : (
          <AssistantMessage key={m.id} message={m} onRetry={retry} />
        ),
      )}
    </div>
  );
}

function UserMessage({ message }: { message: UIMessage }) {
  return (
    <div className="flex justify-end">
      <div className="max-w-[78%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-primary-foreground">
        <p className="whitespace-pre-wrap text-sm leading-relaxed">
          {message.text}
        </p>
      </div>
    </div>
  );
}

function AssistantMessage({
  message,
  onRetry,
}: {
  message: UIMessage;
  onRetry: () => void;
}) {
  const empty = !message.text && !message.error;
  return (
    <div className="flex flex-col gap-2.5">
      {message.tools.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {message.tools.map((t, i) => (
            <ToolChip key={i} tool={t} />
          ))}
        </div>
      )}

      {message.text && (
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
          {message.text}
        </p>
      )}

      {empty && message.streaming && <Thinking />}

      {message.attachments.length > 0 && (
        <MediaGrid items={message.attachments} />
      )}

      {message.error && <ErrorCard error={message.error} onRetry={onRetry} />}
    </div>
  );
}

function ToolChip({ tool }: { tool: ToolCall }) {
  const running = tool.state === "running";
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground">
      {running ? (
        <Loader2 className="size-3.5 animate-spin" />
      ) : (
        <Check className="size-3.5 text-primary" />
      )}
      {running ? `Running ${tool.tool}…` : (tool.title ?? tool.tool)}
    </span>
  );
}

function Thinking() {
  return (
    <div className="flex items-center gap-1 py-1 text-muted-foreground">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="size-1.5 animate-bounce rounded-full bg-current"
          style={{ animationDelay: `${i * 120}ms` }}
        />
      ))}
    </div>
  );
}

function MediaGrid({ items }: { items: Attachment[] }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {items.map((a, i) => {
        const src = a.url ?? (a.data ? `data:${a.mime ?? "image/jpeg"};base64,${a.data}` : undefined);
        if (!src) return null;
        return (
          <figure
            key={i}
            className="overflow-hidden rounded-lg border border-border bg-card"
          >
            {a.kind === "video" ? (
              <video src={src} controls className="aspect-video w-full object-cover" />
            ) : (
              <img src={src} alt={a.caption ?? ""} className="aspect-video w-full object-cover" />
            )}
            {a.caption && (
              <figcaption className="truncate px-2 py-1 text-[11px] text-muted-foreground">
                {a.caption}
              </figcaption>
            )}
          </figure>
        );
      })}
    </div>
  );
}

function ErrorCard({
  error,
  onRetry,
}: {
  error: AgentError;
  onRetry: () => void;
}) {
  return (
    <div
      className={cn(
        "flex items-start justify-between gap-3 rounded-xl border p-3",
        "border-destructive/30 bg-destructive/5",
      )}
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
        <div>
          <p className="text-sm font-medium">{error.message}</p>
          <p className="text-xs text-muted-foreground">
            {error.name}
            {error.statusCode ? ` · ${error.statusCode}` : ""}
          </p>
        </div>
      </div>
      {error.isRetryable && (
        <Button variant="outline" size="sm" onClick={onRetry} className="shrink-0 gap-1.5">
          <RotateCcw className="size-4" /> Retry
        </Button>
      )}
    </div>
  );
}
