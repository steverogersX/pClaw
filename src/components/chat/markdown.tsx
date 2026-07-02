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
        {children}
      </Streamdown>
    </CitationsProvider>
  );
});
