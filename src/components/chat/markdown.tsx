import { memo } from "react";
import { Streamdown } from "streamdown";
import { code } from "@streamdown/code";
import { math } from "@streamdown/math";
import { cn } from "@/lib/utils";

// Streamdown is a drop-in for react-markdown built for AI streaming: it parses
// *incomplete* markdown safely (half-open code fences / tables during a token
// stream), and renders GFM, Shiki-highlighted code, and KaTeX math. Plugins are
// declared once and shared across every message.
const plugins = { code, math };

export const Markdown = memo(function Markdown({
  children,
  streaming,
  className,
}: {
  children: string;
  streaming?: boolean;
  className?: string;
}) {
  return (
    <Streamdown
      animated
      isAnimating={streaming}
      plugins={plugins}
      className={cn(
        "streamdown-body text-[15px] leading-7 text-foreground",
        className,
      )}
    >
      {children}
    </Streamdown>
  );
});
