import { useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Loader2,
  RotateCcw,
  RotateCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useChatContext } from "@/components/chat/chat-provider";
import { Markdown } from "@/components/chat/markdown";
import { SourceBadge } from "@/components/chat/source-badge";
import type { ToolCall, UIMessage } from "@/hooks/use-chat";
import type { AgentError, Attachment } from "@/lib/agent";
import { cn } from "@/lib/utils";

export function ChatThread() {
  const { messages, status, retry, regenerate } = useChatContext();
  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-8">
      {messages.map((m, i) =>
        m.role === "user" ? (
          <UserMessage key={m.id} message={m} />
        ) : (
          <AssistantMessage
            key={m.id}
            message={m}
            onRetry={retry}
            onRegenerate={regenerate}
            canRegenerate={i === messages.length - 1 && status !== "streaming"}
          />
        ),
      )}
    </div>
  );
}

function UserMessage({ message }: { message: UIMessage }) {
  return (
    <div className="flex justify-end">
      <div className="max-w-[80%] rounded-lg bg-secondary px-3.5 py-2 text-secondary-foreground">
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
  onRegenerate,
  canRegenerate,
}: {
  message: UIMessage;
  onRetry: () => void;
  onRegenerate: () => void;
  canRegenerate: boolean;
}) {
  const empty = !message.text && !message.error;
  const showActions = !message.streaming && !message.error && !!message.text;
  return (
    <div className="flex flex-col gap-2.5">
      {message.tools.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {message.tools.map((t, i) => (
            <ToolChip key={i} tool={t} />
          ))}
        </div>
      )}

      {message.attachments.length > 0 && (
        <MediaGrid items={message.attachments} />
      )}

      {message.text && (
        <Markdown streaming={message.streaming} citations={message.citations}>
          {message.text}
        </Markdown>
      )}

      {empty && message.streaming && <Thinking />}

      {message.error && <ErrorCard error={message.error} onRetry={onRetry} />}

      {showActions && (
        <MessageActions
          text={message.text}
          onRegenerate={canRegenerate ? onRegenerate : undefined}
        />
      )}
    </div>
  );
}

function MessageActions({
  text,
  onRegenerate,
}: {
  text: string;
  onRegenerate?: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="-ml-1.5 flex items-center gap-0.5 text-muted-foreground">
      <Button
        variant="ghost"
        size="icon"
        className="size-7 hover:text-foreground"
        onClick={copy}
        aria-label="Copy response"
      >
        {copied ? (
          <Check className="size-3.5 text-primary" />
        ) : (
          <Copy className="size-3.5" />
        )}
      </Button>
      {onRegenerate && (
        <Button
          variant="ghost"
          size="icon"
          className="size-7 hover:text-foreground"
          onClick={onRegenerate}
          aria-label="Regenerate response"
        >
          <RotateCw className="size-3.5" />
        </Button>
      )}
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
  const [zoomed, setZoomed] = useState<Attachment | null>(null);

  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {items.map((a, i) => {
          const src = a.url ?? (a.data ? `data:${a.mime ?? "image/jpeg"};base64,${a.data}` : undefined);
          if (!src) return null;
          const hasSource = a.appName || a.sourceUrl;
          return (
            <figure
              key={i}
              className="group/media relative overflow-hidden rounded-lg border border-border bg-card"
            >
              {a.kind === "video" ? (
                <video src={src} controls className="aspect-video w-full object-cover" />
              ) : (
                <button
                  type="button"
                  onClick={() => setZoomed(a)}
                  className="block w-full cursor-zoom-in"
                  aria-label="View full size"
                >
                  <img
                    src={src}
                    alt={a.caption ?? ""}
                    className="aspect-video w-full scale-100 object-cover transition-transform duration-200 group-hover/media:scale-105"
                  />
                  {hasSource && (
                    <>
                      {/* Google-Images-style scrim so the source chip stays legible over any screenshot */}
                      <span
                        aria-hidden
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/70 to-transparent"
                      />
                      <SourceBadge
                        appName={a.appName}
                        sourceUrl={a.sourceUrl}
                        className="absolute bottom-1.5 left-1.5"
                      />
                    </>
                  )}
                </button>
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

      <Dialog open={!!zoomed} onOpenChange={(open) => !open && setZoomed(null)}>
        <DialogContent className="max-w-4xl border-none bg-transparent p-0 shadow-none sm:max-w-4xl [&>button]:text-white [&>button]:hover:opacity-80">
          <DialogTitle className="sr-only">
            {zoomed?.caption ?? "Screenshot"}
          </DialogTitle>
          {zoomed && (
            <img
              src={
                zoomed.url ??
                `data:${zoomed.mime ?? "image/jpeg"};base64,${zoomed.data}`
              }
              alt={zoomed.caption ?? ""}
              className="max-h-[85vh] w-full rounded-lg object-contain"
            />
          )}
        </DialogContent>
      </Dialog>
    </>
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
