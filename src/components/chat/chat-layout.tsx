import { Link } from "react-router-dom";
import { Plus, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { ChatSidebar } from "@/components/chat/chat-sidebar";
import { AppBanner } from "@/components/app-banner";

export function ChatLayout({
  title,
  children,
}: {
  title: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-screen flex-col">
      <AppBanner />
      <SidebarProvider className="min-h-0 flex-1">
        <ChatSidebar />
        <SidebarInset className="flex h-full min-w-0 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border px-3">
          <div className="flex items-center gap-1">
            <SidebarTrigger className="text-muted-foreground" />
            <Button
              asChild
              variant="ghost"
              size="icon"
              className="size-8 text-muted-foreground"
              aria-label="New chat"
            >
              <Link to="/">
                <Plus className="size-4" />
              </Link>
            </Button>
            <Separator orientation="vertical" className="mx-1 !h-5" />
            {title}
          </div>

          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="gap-1.5">
              <span className="size-1.5 rounded-full bg-primary" />
              Local memory
            </Badge>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 text-muted-foreground"
              aria-label="Share"
            >
              <Share2 className="size-4" />
            </Button>
          </div>
        </header>

          <div className="flex min-h-0 flex-1 flex-col">{children}</div>
        </SidebarInset>
      </SidebarProvider>
    </div>
  );
}
