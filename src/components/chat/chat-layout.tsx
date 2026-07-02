import { MoreHorizontal, Share2, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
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
    <SidebarProvider>
      <ChatSidebar />
      <SidebarInset className="flex h-svh min-w-0 flex-col">
        {/* Banner lives in the content column so the fixed, full-height sidebar
            isn't occluded by it and can scroll its own list correctly. */}
        <AppBanner />
        {/* Notion-style breadcrumb strip: quiet, borderless, compact */}
        <header className="flex h-11 shrink-0 items-center justify-between gap-2 px-2.5">
            <div className="flex min-w-0 items-center gap-1.5">
              <SidebarTrigger className="size-7 text-muted-foreground hover:text-foreground" />
              <div className="flex min-w-0 items-center gap-1 text-sm">
                {title}
              </div>
            </div>

            <div className="flex items-center gap-0.5 text-muted-foreground">
              <span className="mr-1 hidden items-center gap-1.5 rounded-md px-2 py-1 text-xs text-muted-foreground sm:flex">
                <span className="size-1.5 rounded-full bg-primary" />
                Local memory
              </span>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-[13px] font-normal text-muted-foreground hover:text-foreground"
              >
                <Share2 className="size-4" /> Share
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-7 text-muted-foreground hover:text-foreground"
                aria-label="Favorite"
              >
                <Star className="size-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-7 text-muted-foreground hover:text-foreground"
                aria-label="More"
              >
                <MoreHorizontal className="size-4" />
              </Button>
            </div>
          </header>

          <div className="flex min-h-0 flex-1 flex-col">{children}</div>
        </SidebarInset>
      </SidebarProvider>
  );
}
