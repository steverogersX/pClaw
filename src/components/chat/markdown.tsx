import { memo } from "react";
import { Streamdown } from "streamdown";
import { code } from "@streamdown/code";
import { math } from "@streamdown/math";
import { cn } from "@/lib/utils";
import { CitationLink, CitationsProvider } from "@/components/chat/citation";
import type { Citation } from "@/lib/agent";

// Streamdown is a drop-in for react-markdown built for AI streaming: it parses
// *incomplete* markdown safely (half-open code fences / tables during a token
// stream), and renders GFM, Shiki-highlighted code, and KaTeX math. Plugins are
// declared once and shared across every message.
const plugins = { code, math };
const components = { a: CitationLink };

// Collapses adjacent citation links — [1](#cite-1)[2](#cite-2) — into a single
// link (#cite-1,2) so they render as one Perplexity-style icon cluster instead
// of two separate hoverable chips. Leaves a still-streaming, unterminated
// citation untouched (the regex only matches fully-closed links).
function mergeCitationGroups(text: string): string {
  return text.replace(/(?:\[\d+\]\(#cite-\d+\)[ \t]*){2,}/g, (group) => {
    const ns = [...group.matchAll(/\[(\d+)\]\(#cite-\d+\)/g)].map((m) => m[1]);
    return `[${ns.join(",")}](#cite-${ns.join(",")})`;
  });
}

export const Markdown = memo(function Markdown({
  children,
  streaming,
  citations,
  className,
}: {
  children: string;
  streaming?: boolean;
  citations?: Citation[];
  className?: string;
}) {
  return (
    <CitationsProvider value={citations ?? []}>
      <Streamdown
        animated
        isAnimating={streaming}
        plugins={plugins}
        components={components}
        className={cn(
          "streamdown-body text-[15px] leading-7 text-foreground",
          className,
        )}
      >
        {mergeCitationGroups(children)}
      </Streamdown>
    </CitationsProvider>
  );
});
