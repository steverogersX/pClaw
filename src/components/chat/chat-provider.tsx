import { createContext, use } from "react";
import { useChat } from "@/hooks/use-chat";

type ChatValue = ReturnType<typeof useChat>;

const ChatContext = createContext<ChatValue | null>(null);

export function ChatProvider({ children }: { children: React.ReactNode }) {
  const chat = useChat();
  return <ChatContext value={chat}>{children}</ChatContext>;
}

export function useChatContext(): ChatValue {
  const ctx = use(ChatContext);
  if (!ctx) throw new Error("useChatContext must be used within a ChatProvider");
  return ctx;
}
