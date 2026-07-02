import { AppWindow, Mic, Monitor } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { TODAY_TIMELINE, type TimelineKind } from "@/lib/chat-data";

const KIND: Record<
  TimelineKind,
  { icon: LucideIcon; label: string; node: string }
> = {
  screen: { icon: Monitor, label: "Screen", node: "bg-primary/10 text-primary" },
  audio: { icon: Mic, label: "Audio", node: "bg-chart-5/15 text-chart-5" },
  window: {
    icon: AppWindow,
    label: "Window",
    node: "bg-chart-3/15 text-chart-3",
  },
};

function clock(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const period = h < 12 ? "AM" : "PM";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${m.toString().padStart(2, "0")} ${period}`;
}

export function MemoryTimeline({
  onOpen,
}: {
  onOpen?: (title: string) => void;
}) {
  const entries = [...TODAY_TIMELINE].sort((a, b) => a.at - b.at);

  return (
    <section>
      <div className="mb-3 flex items-center justify-between px-1">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/60">
          Today
        </p>
        <span className="text-xs text-muted-foreground/70">
          {entries.length} memories captured
        </span>
      </div>

      <ol className="relative">
        {entries.map((e, i) => {
          const meta = KIND[e.kind];
          const Icon = meta.icon;
          const last = i === entries.length - 1;
          return (
            <li key={e.id} className="relative flex gap-3.5 pb-1.5">
              {/* vertical rail */}
              {!last && (
                <span
                  aria-hidden
                  className="absolute left-4 top-9 h-[calc(100%-1.25rem)] w-px -translate-x-1/2 bg-border"
                />
              )}

              {/* node */}
              <span
                className={cn(
                  "relative z-10 mt-1 grid size-8 shrink-0 place-items-center rounded-full ring-4 ring-background",
                  meta.node,
                )}
              >
                <Icon className="size-4" />
              </span>

              {/* content */}
              <button
                onClick={() => onOpen?.(`Tell me more about: ${e.title}`)}
                className="group -mt-0.5 mb-1 flex-1 rounded-lg px-3 py-2 text-left transition-colors hover:bg-accent"
              >
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-medium text-foreground">
                    {e.title}
                  </span>
                  <Badge
                    variant="secondary"
                    className="h-5 shrink-0 px-1.5 text-[10px] font-normal text-muted-foreground"
                  >
                    {meta.label}
                  </Badge>
                </div>
                <p className="mt-0.5 line-clamp-1 text-[13px] text-muted-foreground">
                  {e.detail}
                </p>
                <p className="mt-1 text-[11px] tabular-nums text-muted-foreground/70">
                  {e.app} · {clock(e.at)}
                </p>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
