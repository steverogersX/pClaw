import { useNavigate } from "react-router-dom";
import { ArrowUpRight, Home, Sparkles } from "lucide-react";
import { ChatLayout } from "@/components/chat/chat-layout";
import { ChatComposer } from "@/components/chat/chat-composer";
import { useChatContext } from "@/components/chat/chat-provider";
import { SUGGESTIONS } from "@/lib/chat-data";
import { cn } from "@/lib/utils";

export default function ChatHome() {
  const navigate = useNavigate();
  const { send, status } = useChatContext();

  const start = (text: string) => {
    send(text);
    navigate("/c/live");
  };

  return (
    <ChatLayout
      title={
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <Home className="size-4" />
          <span className="text-foreground">Home</span>
        </span>
      }
    >
      <div className="flex h-full flex-col items-center justify-center px-4">
        <div className="w-full max-w-2xl">
          <div className="mb-8 px-1">
            <h1 className="text-[32px] font-bold leading-tight tracking-tight text-foreground">
              Good evening, Bruce
            </h1>
            <p className="mt-1 text-[15px] text-muted-foreground">
              Ask your memory anything you&apos;ve seen, said, or heard.
            </p>
          </div>

          <ChatComposer
            onSend={start}
            busy={status === "streaming"}
            className="px-0"
          />

          <div className="mt-6 px-1">
            <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground/60">
              Suggested
            </p>
            <div className="overflow-hidden rounded-lg border border-border">
              {SUGGESTIONS.map((s, i) => (
                <button
                  key={s}
                  onClick={() => start(s)}
                  className={cn(
                    "group flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-sm transition-colors hover:bg-accent",
                    i > 0 && "border-t border-border",
                  )}
                >
                  <span className="flex items-center gap-2.5 text-foreground/90">
                    <Sparkles className="size-4 shrink-0 text-muted-foreground" />
                    {s}
                  </span>
                  <ArrowUpRight className="size-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </ChatLayout>
  );
}
