import { AppWindow, AudioLines, Copy, Monitor, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  type ChatMessage,
  type MemorySource,
  SAMPLE_THREAD,
} from "@/lib/chat-data";
import { cn } from "@/lib/utils";

const sourceIcon = {
  screen: Monitor,
  audio: AudioLines,
  window: AppWindow,
} as const;

function SourceChip({ source }: { source: MemorySource }) {
  const Icon = sourceIcon[source.kind];
  return (
    <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-2.5 py-1.5">
      <Icon className="size-3.5 text-primary" />
      <div className="leading-tight">
        <p className="text-xs font-medium">{source.label}</p>
        <p className="text-[10px] text-muted-foreground">{source.meta}</p>
      </div>
    </div>
  );
}

function UserMessage({ message }: { message: ChatMessage }) {
  return (
    <div className="flex justify-end">
      <div className="max-w-[78%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-primary-foreground">
        <p className="text-sm leading-relaxed">{message.content}</p>
      </div>
    </div>
  );
}

function AssistantMessage({ message }: { message: ChatMessage }) {
  return (
    <div className="flex">
      <div className="min-w-0 flex-1">
        <p className="text-sm leading-relaxed text-foreground">
          {message.content}
        </p>

        {message.sources && (
          <div className="mt-3 flex flex-wrap gap-2">
            {message.sources.map((s, i) => (
              <SourceChip key={i} source={s} />
            ))}
          </div>
        )}

        <div className="mt-2 flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="size-7 text-muted-foreground"
            aria-label="Copy"
          >
            <Copy className="size-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-7 text-muted-foreground"
            aria-label="Regenerate"
          >
            <RotateCcw className="size-3.5" />
          </Button>
          <span className="ml-1 text-xs text-muted-foreground">
            {message.time}
          </span>
        </div>
      </div>
    </div>
  );
}

export function ChatThread() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-8 px-4 py-8">
      {SAMPLE_THREAD.map((m) => (
        <div
          key={m.id}
          className={cn(m.role === "assistant" && "animate-in fade-in-50")}
        >
          {m.role === "user" ? (
            <UserMessage message={m} />
          ) : (
            <AssistantMessage message={m} />
          )}
        </div>
      ))}
    </div>
  );
}
