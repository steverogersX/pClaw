import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Home } from "lucide-react";
import { ChatLayout } from "@/components/chat/chat-layout";
import { ChatComposer } from "@/components/chat/chat-composer";
import { MemoryTimeline } from "@/components/home/memory-timeline";
import { useChatContext } from "@/components/chat/chat-provider";

function greeting(hour: number) {
  if (hour < 5) return "Good night";
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export default function ChatHome() {
  const navigate = useNavigate();
  const { send, stop, status, newChat } = useChatContext();

  // Landing on Home always starts a clean conversation.
  useEffect(() => newChat(), [newChat]);

  const now = new Date();
  const hello = greeting(now.getHours());
  const dateLabel = now.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  const start = (text: string) => {
    const id = send(text);
    if (id) navigate(`/c/${id}`);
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
      <div className="flex h-full flex-col items-center overflow-y-auto px-4 py-10">
        <div className="w-full max-w-2xl">
          {/* Greeting */}
          <div className="mb-7 px-1">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground/70">
              {dateLabel}
            </p>
            <h1 className="mt-2 text-[34px] font-bold leading-[1.15] tracking-tight text-foreground">
              {hello}, Bruce
            </h1>
            <p className="mt-1.5 text-[15px] text-muted-foreground">
              Ask your memory anything you&apos;ve seen, said, or heard.
            </p>
          </div>

          <ChatComposer
            onSend={start}
            onStop={stop}
            busy={status === "streaming"}
            className="px-0"
          />

          {/* Today's captured memories */}
          <div className="mt-9 px-1">
            <MemoryTimeline onOpen={start} />
          </div>
        </div>
      </div>
    </ChatLayout>
  );
}
