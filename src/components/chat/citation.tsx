import { createContext, useContext, type AnchorHTMLAttributes } from "react";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { SourceBadge } from "@/components/chat/source-badge";
import type { Citation as CitationData } from "@/lib/agent";

const CitationsContext = createContext<CitationData[]>([]);
export const CitationsProvider = CitationsContext.Provider;

const CITE_HREF = /^#cite-(\d+)$/;

// Overrides Streamdown's <a> rendering: [n](#cite-n) links become a hoverable
// citation chip; any other link renders normally. `#`-prefixed fragments are
// never blocked by markdown URL sanitizers, so this is safe without allow-listing
// a custom scheme.
export function CitationLink(props: AnchorHTMLAttributes<HTMLAnchorElement>) {
  const citations = useContext(CitationsContext);
  const match = typeof props.href === "string" ? props.href.match(CITE_HREF) : null;

  if (!match) return <a {...props} />;

  const citation = citations.find((c) => c.n === Number(match[1]));
  if (!citation) return <sup className="text-[10px] text-muted-foreground">[{match[1]}]</sup>;

  return (
    <HoverCard openDelay={150}>
      <HoverCardTrigger asChild>
        <sup className="cursor-help rounded px-0.5 text-[10px] font-medium text-primary no-underline hover:bg-primary/10">
          [{citation.n}]
        </sup>
      </HoverCardTrigger>
      <HoverCardContent className="text-sm">
        <div className="mb-1.5 flex items-center gap-2">
          <SourceBadge
            appName={citation.app}
            sourceUrl={citation.sourceUrl}
            className="bg-secondary text-secondary-foreground"
          />
          {citation.timestamp && (
            <span className="shrink-0 text-[11px] text-muted-foreground">
              {new Date(citation.timestamp).toLocaleTimeString(undefined, {
                hour: "numeric",
                minute: "2-digit",
              })}
            </span>
          )}
        </div>
        <p className="line-clamp-5 text-[13px] leading-snug text-muted-foreground">
          {citation.text}
        </p>
      </HoverCardContent>
    </HoverCard>
  );
}
