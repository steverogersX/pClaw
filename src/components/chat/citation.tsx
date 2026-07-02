import { createContext, useContext, type AnchorHTMLAttributes } from "react";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { SourceBadge, SourceIcon } from "@/components/chat/source-badge";
import type { Citation as CitationData } from "@/lib/agent";

const CitationsContext = createContext<CitationData[]>([]);
export const CitationsProvider = CitationsContext.Provider;

// Matches a single or comma-grouped citation link: #cite-1 or #cite-1,2,3.
// Grouping happens in markdown.tsx (mergeCitationGroups) before this ever sees
// the text, so adjacent [1](#cite-1)[2](#cite-2) become one #cite-1,2 link —
// one hoverable element instead of two overlapping ones.
const CITE_HREF = /^#cite-([\d,]+)$/;

// Overrides Streamdown's <a> rendering: citation links render as a Perplexity-
// style chip (first source's icon + a "+N" count for the rest); any other link
// renders normally. `#`-prefixed fragments are never stripped by markdown URL
// sanitizers, so this is safe without allow-listing a custom scheme.
export function CitationLink(props: AnchorHTMLAttributes<HTMLAnchorElement>) {
  const citations = useContext(CitationsContext);
  const match = typeof props.href === "string" ? props.href.match(CITE_HREF) : null;

  if (!match) return <a {...props} />;

  const ns = match[1].split(",").map(Number);
  const found = ns
    .map((n) => citations.find((c) => c.n === n))
    .filter((c): c is CitationData => !!c);

  if (found.length === 0) {
    return <sup className="text-[10px] text-muted-foreground">[{match[1]}]</sup>;
  }

  const extra = found.length - 1;

  return (
    <HoverCard openDelay={150}>
      <HoverCardTrigger asChild>
        <span className="mx-0.5 inline-flex -translate-y-px cursor-help items-center align-middle">
          <span className="grid size-4 place-items-center overflow-hidden rounded-full bg-muted ring-1 ring-background">
            <SourceIcon
              appName={found[0].app}
              sourceUrl={found[0].sourceUrl}
              className="size-full object-cover"
            />
          </span>
          {extra > 0 && (
            <span className="ml-0.5 rounded-full bg-muted px-1 text-[10px] font-medium leading-4 text-muted-foreground">
              +{extra}
            </span>
          )}
        </span>
      </HoverCardTrigger>
      <HoverCardContent className="w-72 space-y-3 text-sm">
        {found.map((citation) => (
          <div key={citation.n} className="space-y-1">
            <div className="flex items-center gap-2">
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
          </div>
        ))}
      </HoverCardContent>
    </HoverCard>
  );
}
