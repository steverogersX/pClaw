import { useParams } from "react-router-dom";
import { ChevronDown } from "lucide-react";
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
import { useAgentStatus } from "@/hooks/use-agent-status";
import { CHAT_HISTORY } from "@/lib/chat-data";

function titleForId(id?: string) {
  for (const group of CHAT_HISTORY) {
    const match = group.chats.find((c) => c.id === id);
    if (match) return match.title;
  }
  return "New chat";
}

export default function ChatConversation() {
  const { id } = useParams();
  const title = titleForId(id);
  const { running, checking, retry } = useAgentStatus();

  return (
    <ChatLayout
      title={
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="gap-1.5 font-medium">
              <span className="max-w-[40ch] truncate">{title}</span>
              <ChevronDown className="size-4 text-muted-foreground" />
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
      <ScrollArea className="flex-1">
        <ChatThread />
      </ScrollArea>
      <ChatComposer
        agentRunning={running}
        checking={checking}
        onRetry={retry}
      />
    </ChatLayout>
  );
}
