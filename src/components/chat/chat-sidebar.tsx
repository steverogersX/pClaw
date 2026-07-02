import { Link, useLocation } from "react-router-dom";
import {
  ChevronsUpDown,
  Home,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Settings,
  Trash2,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { ModeToggle } from "@/components/mode-toggle";
import { CHAT_HISTORY } from "@/lib/chat-data";

export function ChatSidebar() {
  const { pathname } = useLocation();
  return (
    <Sidebar className="border-r border-sidebar-border">
      {/* Workspace switcher — Notion's top-left identity block */}
      <SidebarHeader className="p-1.5">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-sidebar-accent">
              <div className="grid size-6 shrink-0 place-items-center rounded bg-primary text-[13px] font-semibold text-primary-foreground">
                p
              </div>
              <span className="flex-1 truncate text-sm font-semibold">
                pClaw
              </span>
              <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-60">
            <DropdownMenuLabel className="flex items-center gap-2 font-normal">
              <Avatar className="size-8">
                <AvatarFallback className="bg-primary/15 text-[11px] font-semibold text-primary">
                  BW
                </AvatarFallback>
              </Avatar>
              <div className="grid leading-tight">
                <span className="truncate text-sm font-medium">Bruce Wayne</span>
                <span className="truncate text-xs text-muted-foreground">
                  roshan@vocallabsai.com
                </span>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/settings">
                <Settings className="size-4" /> Settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem>Manage memory</DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/onboarding">Replay onboarding</Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarHeader>

      <SidebarContent className="gap-0 px-1.5">
        {/* Primary navigation — quiet rows, no colored buttons */}
        <SidebarGroup className="py-1">
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton className="text-sidebar-foreground/80">
                  <Search className="size-4 text-muted-foreground" />
                  <span>Search</span>
                  <kbd className="ml-auto font-sans text-[11px] font-normal text-muted-foreground/70">
                    ⌘K
                  </kbd>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  isActive={pathname === "/"}
                  className="text-sidebar-foreground/80 data-[active=true]:text-sidebar-foreground"
                >
                  <Link to="/">
                    <Home className="size-4 text-muted-foreground" />
                    <span>Home</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  className="text-sidebar-foreground/80"
                >
                  <Link to="/">
                    <Plus className="size-4 text-muted-foreground" />
                    <span>New chat</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Recents, grouped by day like a Notion page tree */}
        {CHAT_HISTORY.map((group) => (
          <SidebarGroup key={group.label} className="py-1">
            <SidebarGroupLabel className="px-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground/60">
              {group.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.chats.map((chat) => (
                  <SidebarMenuItem key={chat.id}>
                    <SidebarMenuButton
                      asChild
                      isActive={pathname === `/c/${chat.id}`}
                      tooltip={chat.title}
                      className="text-sidebar-foreground/80 data-[active=true]:text-sidebar-foreground"
                    >
                      <Link to={`/c/${chat.id}`}>
                        <MessageSquare className="size-4 shrink-0 text-muted-foreground" />
                        <span className="truncate">{chat.title}</span>
                      </Link>
                    </SidebarMenuButton>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <SidebarMenuAction showOnHover>
                          <MoreHorizontal className="size-4" />
                          <span className="sr-only">Chat options</span>
                        </SidebarMenuAction>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-40">
                        <DropdownMenuItem>
                          <Pencil className="size-4" /> Rename
                        </DropdownMenuItem>
                        <DropdownMenuItem variant="destructive">
                          <Trash2 className="size-4" /> Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      {/* Account block pinned to the bottom */}
      <SidebarFooter className="p-1.5">
        <div className="flex items-center gap-1">
          <SidebarMenuButton asChild className="h-9 flex-1">
            <Link to="/settings">
              <Avatar className="size-6">
                <AvatarFallback className="bg-primary/15 text-[10px] font-semibold text-primary">
                  BW
                </AvatarFallback>
              </Avatar>
              <div className="grid flex-1 leading-tight">
                <span className="truncate text-sm">Bruce Wayne</span>
              </div>
            </Link>
          </SidebarMenuButton>
          <ModeToggle />
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
