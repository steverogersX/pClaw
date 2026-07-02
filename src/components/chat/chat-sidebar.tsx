import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import {
  ChevronsUpDown,
  Home,
  Loader2,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Settings,
  Trash2,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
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
import {
  deleteSession,
  listSessions,
  renameSession,
  type SessionSummary,
} from "@/lib/agent";

const DAY = 86_400_000;
const PAGE_SIZE = 20;

function groupByDay(sessions: SessionSummary[]) {
  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();
  const order = ["Today", "Yesterday", "Previous 7 days", "Older"] as const;
  const buckets: Record<string, SessionSummary[]> = {
    Today: [],
    Yesterday: [],
    "Previous 7 days": [],
    Older: [],
  };
  for (const s of sessions) {
    if (s.updatedAt >= startOfToday) buckets.Today.push(s);
    else if (s.updatedAt >= startOfToday - DAY) buckets.Yesterday.push(s);
    else if (s.updatedAt >= startOfToday - 7 * DAY)
      buckets["Previous 7 days"].push(s);
    else buckets.Older.push(s);
  }
  return order
    .map((label) => ({ label, items: buckets[label] }))
    .filter((g) => g.items.length > 0);
}

function Recents() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["sessions"],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await listSessions(pageParam as number, PAGE_SIZE);
      if (error) throw new Error(error.message);
      return data!;
    },
    getNextPageParam: (last) => last.nextOffset ?? undefined,
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["sessions"] });

  const remove = useMutation({
    mutationFn: (id: string) => deleteSession(id),
    onSuccess: (_r, id) => {
      invalidate();
      if (pathname === `/c/${id}`) navigate("/");
    },
  });

  const rename = useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) =>
      renameSession(id, title),
    onSuccess: invalidate,
  });

  // Infinite scroll: load the next page when the sentinel nears the bottom of
  // the sidebar's own scroll container.
  const sentinelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasNextPage) return;
    const root = el.closest('[data-slot="sidebar-content"]') as HTMLElement | null;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && hasNextPage && !isFetchingNextPage) {
          void fetchNextPage();
        }
      },
      { root, rootMargin: "160px" },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const commitRename = (id: string) => {
    const title = draft.trim();
    if (title) rename.mutate({ id, title });
    setRenamingId(null);
  };

  const sessions = data?.pages.flatMap((p) => p.items) ?? [];
  const groups = groupByDay(sessions);

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 px-3 py-4 text-xs text-muted-foreground">
        <Loader2 className="size-3.5 animate-spin" /> Loading chats…
      </div>
    );
  }

  if (isError) {
    return (
      <div className="px-3 py-4 text-xs text-muted-foreground">
        <p className="text-destructive">
          {(error as Error)?.message ?? "Couldn't load chats"}
        </p>
        <button
          onClick={() => refetch()}
          className="mt-1 underline underline-offset-2 hover:text-foreground"
        >
          Retry
        </button>
      </div>
    );
  }

  if (groups.length === 0) {
    return (
      <p className="px-3 py-4 text-xs text-muted-foreground/70">
        No conversations yet.
      </p>
    );
  }

  return (
    <>
      {groups.map((group) => (
        <SidebarGroup key={group.label} className="py-1">
          <SidebarGroupLabel className="px-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground/60">
            {group.label}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {group.items.map((chat) => (
                <SidebarMenuItem key={chat.id}>
                  {renamingId === chat.id ? (
                    <div className="px-1 py-0.5">
                      <Input
                        autoFocus
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onBlur={() => commitRename(chat.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") commitRename(chat.id);
                          if (e.key === "Escape") setRenamingId(null);
                        }}
                        className="h-8 text-sm"
                      />
                    </div>
                  ) : (
                    <>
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
                          <DropdownMenuItem
                            onSelect={() => {
                              setDraft(chat.title);
                              setRenamingId(chat.id);
                            }}
                          >
                            <Pencil className="size-4" /> Rename
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            variant="destructive"
                            onSelect={() => remove.mutate(chat.id)}
                          >
                            <Trash2 className="size-4" /> Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </>
                  )}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      ))}

      {/* Infinite-scroll sentinel */}
      <div ref={sentinelRef} className="h-1" />
      {isFetchingNextPage && (
        <div className="flex items-center justify-center py-2 text-muted-foreground">
          <Loader2 className="size-3.5 animate-spin" />
        </div>
      )}
    </>
  );
}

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
                <SidebarMenuButton asChild className="text-sidebar-foreground/80">
                  <Link to="/">
                    <Plus className="size-4 text-muted-foreground" />
                    <span>New chat</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Recents — real sessions from the agent DB, paginated + grouped by day */}
        <Recents />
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
