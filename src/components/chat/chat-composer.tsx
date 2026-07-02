import { useState } from "react";
import {
  ArrowUp,
  ChevronDown,
  Clock,
  Loader2,
  Paperclip,
  PlugZap,
  RotateCcw,
  Square,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export function ChatComposer({
  onSend,
  onStop,
  className,
  busy = false,
  agentRunning = true,
  checking = false,
  onRetry,
}: {
  onSend?: (text: string) => void;
  onStop?: () => void;
  className?: string;
  busy?: boolean;
  agentRunning?: boolean;
  checking?: boolean;
  onRetry?: () => void;
}) {
  const [input, setInput] = useState("");

  const submit = () => {
    const text = input.trim();
    if (!text || busy) return;
    onSend?.(text);
    setInput("");
  };

  return (
    <div className={cn("mx-auto w-full max-w-3xl px-4 pb-4", className)}>
      <div className="overflow-hidden rounded-lg border border-border bg-background transition-colors focus-within:border-muted-foreground/40">
        <Textarea
          rows={1}
          value={input}
          onChange={(e) => setInput(e.currentTarget.value)}
          placeholder="Ask your memory anything…"
          className="max-h-44 min-h-11 resize-none border-0 bg-transparent px-3.5 py-3 text-sm shadow-none focus-visible:ring-0"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
        />
        <div className="flex items-center justify-between gap-2 px-2.5 pb-2.5">
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="size-8 text-muted-foreground"
              aria-label="Attach"
            >
              <Paperclip className="size-4" />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 gap-1.5 text-muted-foreground"
                >
                  <Clock className="size-4" />
                  All time
                  <ChevronDown className="size-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuItem>Today</DropdownMenuItem>
                <DropdownMenuItem>Past 7 days</DropdownMenuItem>
                <DropdownMenuItem>Past 30 days</DropdownMenuItem>
                <DropdownMenuItem>All time</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          {busy ? (
            <Button
              size="icon"
              className="size-7 rounded-md"
              aria-label="Stop generating"
              onClick={onStop}
            >
              <Square className="size-3.5 fill-current" />
            </Button>
          ) : (
            <Button
              size="icon"
              className="size-7 rounded-md"
              aria-label="Send"
              onClick={submit}
              disabled={!input.trim()}
            >
              <ArrowUp className="size-4" />
            </Button>
          )}
        </div>

        {!agentRunning && (
          <div className="flex items-center justify-between gap-2 border-t border-border bg-amber-500/10 px-3 py-1.5 dark:bg-amber-400/10">
            <div className="flex min-w-0 items-center gap-2 text-xs">
              <PlugZap className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <span className="truncate text-foreground/90">
                Local agent isn&apos;t running — capture is paused.
              </span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={onRetry}
              disabled={checking}
              className="h-6 shrink-0 gap-1 px-2 text-xs font-medium hover:bg-background/60"
            >
              {checking ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <RotateCcw className="size-3.5" />
              )}
              {checking ? "Checking…" : "Retry"}
            </Button>
          </div>
        )}
      </div>

      {agentRunning && (
        <p className="mt-2 text-center text-xs text-muted-foreground">
          pClaw searches only what&apos;s stored locally on this device.
        </p>
      )}
    </div>
  );
}
