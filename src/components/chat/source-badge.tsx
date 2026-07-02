import { useEffect, useState } from "react";
import {
  Code2,
  FileText,
  Folder,
  Globe,
  Mail,
  MessageSquare,
  Monitor,
  Terminal,
  Video,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { getNativeAppIcon } from "@/lib/native-icon";

const APP_ICONS: Array<{ match: RegExp; icon: LucideIcon }> = [
  { match: /chrome|firefox|edge|safari|brave|arc\b/i, icon: Globe },
  { match: /code|cursor|webstorm|intellij|pycharm/i, icon: Code2 },
  { match: /terminal|iterm|powershell|cmd\.exe|wt\.exe/i, icon: Terminal },
  { match: /slack|teams|discord|zoom|meet/i, icon: MessageSquare },
  { match: /outlook|mail|gmail/i, icon: Mail },
  { match: /notion|word|docs|notepad/i, icon: FileText },
  { match: /explorer|finder|files/i, icon: Folder },
  { match: /zoom|meet|obs/i, icon: Video },
];

function appIcon(appName?: string): LucideIcon {
  if (!appName) return Monitor;
  const hit = APP_ICONS.find((e) => e.match.test(appName));
  return hit?.icon ?? Monitor;
}

export function domainOf(url?: string): string | undefined {
  if (!url) return undefined;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return undefined;
  }
}

// Fetches the site's own /favicon.ico directly rather than a third-party proxy
// (Google/DDG) — a local-memory app shouldn't leak visited domains. Falls back
// to the real OS app icon (native-icon.ts) for non-browser captures, then a
// generic semantic icon. Shared by SourceBadge (image overlay) and citation
// chips (inline in text) so both resolve icons identically.
export function SourceIcon({
  appName,
  sourceUrl,
  className,
}: {
  appName?: string;
  sourceUrl?: string;
  className?: string;
}) {
  const domain = domainOf(sourceUrl);
  const [faviconFailed, setFaviconFailed] = useState(false);
  const [nativeIcon, setNativeIcon] = useState<string | null>(null);

  useEffect(() => {
    setNativeIcon(null);
    if (domain || !appName) return;
    let cancelled = false;
    getNativeAppIcon(appName).then((icon) => {
      if (!cancelled) setNativeIcon(icon);
    });
    return () => {
      cancelled = true;
    };
  }, [appName, domain]);

  if (domain && !faviconFailed) {
    return (
      <img
        src={`https://${domain}/favicon.ico`}
        alt=""
        className={cn("bg-white/90", className)}
        onError={() => setFaviconFailed(true)}
      />
    );
  }
  if (nativeIcon) {
    return <img src={nativeIcon} alt="" className={className} />;
  }
  const Icon = appIcon(appName);
  return <Icon className={className} />;
}

export function SourceBadge({
  appName,
  sourceUrl,
  className,
}: {
  appName?: string;
  sourceUrl?: string;
  className?: string;
}) {
  const label = domainOf(sourceUrl) ?? appName;
  if (!label) return null;

  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 rounded-full bg-black/55 px-2 py-1 text-[11px] font-medium text-white backdrop-blur-sm",
        className,
      )}
    >
      <SourceIcon
        appName={appName}
        sourceUrl={sourceUrl}
        className="size-3.5 shrink-0 rounded-sm"
      />
      <span className="truncate">{label}</span>
    </span>
  );
}
