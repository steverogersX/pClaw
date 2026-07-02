import { useState } from "react";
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

function domainOf(url?: string): string | undefined {
  if (!url) return undefined;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return undefined;
  }
}

// Fetches the site's own /favicon.ico directly rather than a third-party proxy
// (Google/DDG) — a local-memory app shouldn't leak visited domains.
export function SourceBadge({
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
  const label = domain ?? appName;
  if (!label) return null;

  const Icon = appIcon(appName);

  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 rounded-full bg-black/55 px-2 py-1 text-[11px] font-medium text-white backdrop-blur-sm",
        className,
      )}
    >
      {domain && !faviconFailed ? (
        <img
          src={`https://${domain}/favicon.ico`}
          alt=""
          className="size-3.5 shrink-0 rounded-sm bg-white/90"
          onError={() => setFaviconFailed(true)}
        />
      ) : (
        <Icon className="size-3.5 shrink-0" />
      )}
      <span className="truncate">{label}</span>
    </span>
  );
}
