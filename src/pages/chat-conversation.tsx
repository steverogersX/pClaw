import { ChevronDown, MessageSquare } from "lucide-react";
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

export default function ChatConversation() {
  const { messages, send, status } = useChatContext();
  const title = messages.find((m) => m.role === "user")?.text ?? "New chat";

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
            <DropdownMenuItem>Rename</DropdownMenuItem>
            <DropdownMenuItem>Archive</DropdownMenuItem>
            <DropdownMenuItem variant="destructive">Delete</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      }
    >
      <ScrollArea className="min-h-0 flex-1">
        <ChatThread />
      </ScrollArea>
      <ChatComposer
        onSend={send}
        busy={status === "streaming"}
        className="shrink-0"
      />
    </ChatLayout>
  );
}
