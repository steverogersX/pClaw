import { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ChevronDown, Loader2, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ChatLayout } from "@/components/chat/chat-layout";
import { ChatThread } from "@/components/chat/chat-thread";
import { ChatComposer } from "@/components/chat/chat-composer";
import { useChatContext } from "@/components/chat/chat-provider";
import { deleteSession } from "@/lib/agent";

export default function ChatConversation() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { messages, send, stop, status, loading, loadError, openSession } =
    useChatContext();

  // Load this conversation from the DB whenever the route id changes. `openSession`
  // no-ops when it's already the active (e.g. just-started) session.
  useEffect(() => {
    if (id) void openSession(id);
  }, [id, openSession]);

  // Refresh the sidebar list once a reply finishes (new session appears, title
  // firms up from the first user message).
  useEffect(() => {
    if (status === "idle") {
      void queryClient.invalidateQueries({ queryKey: ["sessions"] });
    }
  }, [status, queryClient]);

  const title = messages.find((m) => m.role === "user")?.text ?? "New chat";

  const onDelete = async () => {
    if (!id) return;
    await deleteSession(id);
    void queryClient.invalidateQueries({ queryKey: ["sessions"] });
    navigate("/");
  };

  return (
    <ChatLayout
      title={
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 gap-1.5 px-1.5 font-medium text-foreground"
            >
              <MessageSquare className="size-4 text-muted-foreground" />
              <span className="max-w-[40ch] truncate">{title}</span>
              <ChevronDown className="size-3.5 text-muted-foreground" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuItem variant="destructive" onSelect={onDelete}>
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      }
    >
      <ScrollArea className="min-h-0 flex-1">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Loading conversation…
          </div>
        ) : loadError ? (
          <div className="mx-auto flex max-w-3xl flex-col items-center gap-3 px-4 py-16 text-center">
            <AlertTriangle className="size-5 text-destructive" />
            <p className="text-sm font-medium">Couldn&apos;t load this conversation</p>
            <p className="text-xs text-muted-foreground">{loadError.message}</p>
            <Button variant="outline" size="sm" onClick={() => id && openSession(id)}>
              Try again
            </Button>
          </div>
        ) : (
          <ChatThread />
        )}
      </ScrollArea>
      <ChatComposer
        onSend={send}
        onStop={stop}
        busy={status === "streaming"}
        className="shrink-0"
      />
    </ChatLayout>
  );
}
