import { useNavigate } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { ChatLayout } from "@/components/chat/chat-layout";
import { ChatComposer } from "@/components/chat/chat-composer";
import { useAgentStatus } from "@/hooks/use-agent-status";
import { SUGGESTIONS } from "@/lib/chat-data";

export default function ChatHome() {
  const navigate = useNavigate();
  const { running, checking, retry } = useAgentStatus();
  const start = () => navigate("/c/new");

  return (
    <ChatLayout title={<span className="text-sm font-medium">New chat</span>}>
      <div className="flex h-full flex-col items-center justify-center px-4">
        <div className="w-full max-w-2xl">
          <div className="mb-7 text-center">
            <div className="mx-auto mb-5 grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/20">
              <span className="font-display text-xl font-bold">p</span>
            </div>
            <h1 className="font-display text-3xl font-semibold tracking-tight">
              Good evening, Bruce
            </h1>
            <p className="mt-2 text-[15px] text-muted-foreground">
              Ask your memory anything you&apos;ve seen, said, or heard.
            </p>
          </div>

          <ChatComposer
            onSend={start}
            className="px-0"
            agentRunning={running}
            checking={checking}
            onRetry={retry}
          />

          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={start}
                className="group flex items-center justify-between gap-3 rounded-xl border border-border bg-card/50 px-4 py-3 text-left text-sm transition-colors hover:bg-accent"
              >
                <span className="text-foreground/90">{s}</span>
                <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </ChatLayout>
  );
}
