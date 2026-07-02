import { useQuery } from "@tanstack/react-query";
import { AppWindow, Mic, Monitor, RotateCcw, Sparkles } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  fetchTimeline,
  type TimelineKind,
  type TimelineSession,
} from "@/lib/screenpipe";

const KIND: Record<
  TimelineKind,
  { icon: LucideIcon; label: string; node: string }
> = {
  screen: { icon: Monitor, label: "Screen", node: "bg-primary/10 text-primary" },
  audio: { icon: Mic, label: "Audio", node: "bg-chart-5/15 text-chart-5" },
  window: { icon: AppWindow, label: "Window", node: "bg-chart-3/15 text-chart-3" },
};

function clock(iso: string) {
  return new Date(iso).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

function spanLabel(startAt: string, endAt: string) {
  const mins = Math.round(
    (new Date(endAt).getTime() - new Date(startAt).getTime()) / 60000,
  );
  if (mins < 1) return null;
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

export function MemoryTimeline({
  onOpen,
}: {
  onOpen?: (title: string) => void;
}) {
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ["timeline"],
    queryFn: () => fetchTimeline(),
    staleTime: 60_000,
  });

  const sessions = data ?? [];

  return (
    <section>
      <div className="mb-3 flex items-center justify-between px-1">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/60">
          Today
        </p>
        {!isLoading && !isError && (
          <span className="text-xs text-muted-foreground/70">
            {sessions.length
              ? `${sessions.length} ${sessions.length === 1 ? "moment" : "moments"} captured`
              : "nothing captured yet"}
          </span>
        )}
      </div>

      {isLoading && <TimelineSkeleton />}

      {isError && (
        <div className="rounded-lg border border-border px-4 py-6 text-center">
          <p className="text-sm text-foreground">Couldn&apos;t load your timeline</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {(error as Error)?.message ?? "screenpipe may not be running"}
          </p>
          <button
            onClick={() => refetch()}
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
          >
            <RotateCcw className="size-3.5" /> Retry
          </button>
        </div>
      )}

      {!isLoading && !isError && sessions.length === 0 && (
        <div className="rounded-lg border border-dashed border-border px-4 py-10 text-center">
          <Sparkles className="mx-auto size-5 text-muted-foreground/50" />
          <p className="mt-2 text-sm text-foreground">No memories captured today</p>
          <p className="mt-1 text-xs text-muted-foreground">
            As you work, screen and audio activity will appear here.
          </p>
        </div>
      )}

      {sessions.length > 0 && (
        <ol className={cn("relative transition-opacity", isFetching && "opacity-70")}>
          {sessions.map((s, i) => (
            <TimelineRow
              key={s.id}
              session={s}
              last={i === sessions.length - 1}
              onOpen={onOpen}
            />
          ))}
        </ol>
      )}
    </section>
  );
}

function TimelineRow({
  session: s,
  last,
  onOpen,
}: {
  session: TimelineSession;
  last: boolean;
  onOpen?: (title: string) => void;
}) {
  const meta = KIND[s.kind];
  const Icon = meta.icon;
  const span = spanLabel(s.startAt, s.endAt);
  const prompt =
    s.kind === "audio"
      ? `What was said in the audio around ${clock(s.startAt)} today?`
      : `What was I doing in ${s.app} around ${clock(s.startAt)} today?`;

  return (
    <li className="relative flex gap-3.5 pb-1.5">
      {!last && (
        <span
          aria-hidden
          className="absolute left-4 top-9 h-[calc(100%-1.25rem)] w-px -translate-x-1/2 bg-border"
        />
      )}

      <span
        className={cn(
          "relative z-10 mt-1 grid size-8 shrink-0 place-items-center rounded-full ring-4 ring-background",
          meta.node,
        )}
      >
        <Icon className="size-4" />
      </span>

      <button
        onClick={() => onOpen?.(prompt)}
        className="group -mt-0.5 mb-1 flex-1 rounded-lg px-3 py-2 text-left transition-colors hover:bg-accent"
      >
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-medium text-foreground">
            {s.window || s.app}
          </span>
          <Badge
            variant="secondary"
            className="h-5 shrink-0 px-1.5 text-[10px] font-normal text-muted-foreground"
          >
            {meta.label}
          </Badge>
        </div>
        {s.snippet && (
          <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-muted-foreground">
            {s.snippet}
          </p>
        )}
        <p className="mt-1 flex items-center gap-1.5 text-[11px] tabular-nums text-muted-foreground/70">
          <span>{s.app}</span>
          <span aria-hidden>·</span>
          <span>{clock(s.startAt)}</span>
          {span && (
            <>
              <span aria-hidden>·</span>
              <span>{span}</span>
            </>
          )}
          {s.count > 1 && (
            <>
              <span aria-hidden>·</span>
              <span>{s.count} captures</span>
            </>
          )}
        </p>
      </button>
    </li>
  );
}

function TimelineSkeleton() {
  return (
    <div className="space-y-1.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex gap-3.5 pb-1.5">
          <Skeleton className="mt-1 size-8 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2 px-3 py-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-full max-w-md" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
      ))}
    </div>
  );
}
