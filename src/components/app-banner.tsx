import { useState } from "react";
import { AlertTriangle, ArrowRight, Megaphone, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type BannerVariant = "info" | "warning";

type Banner = {
  id: string;
  variant: BannerVariant;
  message: string;
  action?: string;
};

const BANNERS: Banner[] = [
  {
    id: "agent-down",
    variant: "warning",
    message: "Local agent isn't running — capture is paused.",
    action: "Start agent",
  },
  {
    id: "update-0-2",
    variant: "info",
    message: "pClaw 0.2 is here with faster local search and memory recall.",
    action: "Update now",
  },
];

const variantStyles: Record<BannerVariant, string> = {
  info: "bg-primary/10",
  warning: "bg-amber-500/15 dark:bg-amber-400/10",
};

const iconStyles: Record<BannerVariant, string> = {
  info: "text-primary",
  warning: "text-amber-600 dark:text-amber-400",
};

export function AppBanner() {
  const [dismissed, setDismissed] = useState<string[]>([]);
  const banner = BANNERS.find((b) => !dismissed.includes(b.id));

  if (!banner) return null;

  const Icon = banner.variant === "warning" ? AlertTriangle : Megaphone;

  return (
    <div
      className={cn(
        "relative flex h-9 shrink-0 items-center justify-center gap-2.5 border-b border-border px-10 text-sm",
        variantStyles[banner.variant],
      )}
    >
      <Icon className={cn("size-4 shrink-0", iconStyles[banner.variant])} />
      <span className="truncate text-foreground/90">{banner.message}</span>
      {banner.action && (
        <Button
          size="sm"
          variant="ghost"
          className="h-6 gap-1 px-2 text-xs font-semibold hover:bg-background/60"
        >
          {banner.action}
          <ArrowRight className="size-3" />
        </Button>
      )}
      <button
        onClick={() => setDismissed((d) => [...d, banner.id])}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
        aria-label="Dismiss"
      >
        <X className="size-4" />
      </button>
    </div>
  );
}
