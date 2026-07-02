import { pipe, type ScreenpipeQueryParams, type ContentItem } from "@screenpipe/browser";

export const SCREENPIPE_BASE = "http://localhost:3030";

export async function checkHealth(): Promise<{ ok: boolean; detail: string }> {
  try {
    const res = await fetch(`${SCREENPIPE_BASE}/health`);
    if (!res.ok) return { ok: false, detail: `HTTP ${res.status}` };
    const body = await res.json().catch(() => ({}));
    return { ok: true, detail: body?.status ?? "healthy" };
  } catch (e) {
    return { ok: false, detail: e instanceof Error ? e.message : String(e) };
  }
}

export async function search(params: ScreenpipeQueryParams): Promise<ContentItem[]> {
  const res = await pipe.queryScreenpipe(params);
  return res?.data ?? [];
}

export type { ContentItem, ScreenpipeQueryParams };

// --- authenticated API layer ---------------------------------------------

const API_KEY =
  (import.meta.env.VITE_SCREENPIPE_API_KEY as string | undefined) ??
  "sp-bbbe893a";

export class ScreenpipeError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "ScreenpipeError";
  }
}

async function apiFetch<T>(
  path: string,
  init: RequestInit & { timeoutMs?: number } = {},
): Promise<T> {
  const { timeoutMs = 15000, headers, body, ...rest } = init;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${SCREENPIPE_BASE}${path}`, {
      ...rest,
      body,
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${API_KEY}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...headers,
      },
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new ScreenpipeError(res.status, detail || res.statusText);
    }
    const type = res.headers.get("content-type") ?? "";
    return (type.includes("application/json")
      ? await res.json()
      : await res.text()) as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ScreenpipeError(0, "request timed out");
    }
    if (err instanceof ScreenpipeError) throw err;
    throw new ScreenpipeError(0, err instanceof Error ? err.message : String(err));
  } finally {
    clearTimeout(timer);
  }
}

// --- storage / data management -------------------------------------------

export type StoragePreview = { bytes: number; file_count: number };

export type RetentionStatus = {
  enabled: boolean;
  mode: string;
  retention_days: number;
  total_deleted: number;
  last_cleanup: string | null;
  last_error: string | null;
};

const EPOCH = "1970-01-01T00:00:00.000Z";

export function getMediaUsage(olderThanDays = 0): Promise<StoragePreview> {
  return apiFetch(`/data/storage-preview?older_than_days=${olderThanDays}`);
}

export function getRetentionStatus(): Promise<RetentionStatus> {
  return apiFetch("/retention/status");
}

export function evictMedia(range?: { start: string; end: string }) {
  const body = range ?? { start: EPOCH, end: new Date().toISOString() };
  return apiFetch("/data/evict-media", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function compactDatabase() {
  return apiFetch("/data/compact", { method: "POST" });
}

export function deleteAllData() {
  return apiFetch("/data/delete-range", {
    method: "POST",
    body: JSON.stringify({
      start: EPOCH,
      end: new Date().toISOString(),
      local_only: true,
    }),
  });
}

// --- timeline (grouped capture feed) -------------------------------------

export type TimelineKind = "screen" | "audio" | "window";

export interface TimelineSession {
  id: string;
  kind: TimelineKind;
  app: string;
  window?: string;
  startAt: string; // ISO
  endAt: string; // ISO
  count: number; // number of captures folded into this session
  snippet: string; // representative OCR/transcript text
  frameId?: number;
}

// Consecutive captures from the same app within this gap collapse into one
// session, so the timeline shows "activities", not raw per-second frames.
const SESSION_GAP_MS = 5 * 60 * 1000;

function clean(text: unknown): string {
  return typeof text === "string" ? text.replace(/\s+/g, " ").trim() : "";
}

function normalize(item: any) {
  const c = item?.content ?? {};
  const at = c.timestamp ? new Date(c.timestamp).getTime() : NaN;
  if (Number.isNaN(at)) return null;
  if (item.type === "Audio") {
    const text = clean(c.transcription);
    if (!text) return null;
    return { kind: "audio" as const, app: "Audio", window: undefined, text, at, frameId: undefined };
  }
  return {
    kind: (item.type === "UI" ? "window" : "screen") as TimelineKind,
    app: clean(c.app_name) || "Unknown app",
    window: clean(c.window_name) || undefined,
    text: clean(c.text),
    at,
    frameId: typeof c.frame_id === "number" ? c.frame_id : undefined,
  };
}

/** Fetch a day's captures from screenpipe and fold them into app sessions. */
export async function fetchTimeline(opts?: {
  start?: Date;
  end?: Date;
  limit?: number;
}): Promise<TimelineSession[]> {
  const end = opts?.end ?? new Date();
  const start =
    opts?.start ?? new Date(end.getFullYear(), end.getMonth(), end.getDate());
  const params = new URLSearchParams({
    content_type: "all",
    start_time: start.toISOString(),
    end_time: end.toISOString(),
    limit: String(opts?.limit ?? 500),
  });
  const res = await apiFetch<{ data?: any[] }>(`/search?${params}`);
  const norm = (res.data ?? [])
    .map(normalize)
    .filter((n): n is NonNullable<typeof n> => n !== null)
    .sort((a, b) => a.at - b.at);

  const sessions: TimelineSession[] = [];
  for (const n of norm) {
    const last = sessions[sessions.length - 1];
    if (
      last &&
      last.kind === n.kind &&
      last.app === n.app &&
      n.at - new Date(last.endAt).getTime() < SESSION_GAP_MS
    ) {
      last.endAt = new Date(n.at).toISOString();
      last.count += 1;
      if (!last.snippet && n.text) last.snippet = n.text;
      if (!last.window && n.window) last.window = n.window;
      if (last.frameId === undefined && n.frameId !== undefined)
        last.frameId = n.frameId;
    } else {
      sessions.push({
        id: `${n.kind}-${n.at}`,
        kind: n.kind,
        app: n.app,
        window: n.window,
        startAt: new Date(n.at).toISOString(),
        endAt: new Date(n.at).toISOString(),
        count: 1,
        snippet: n.text,
        frameId: n.frameId,
      });
    }
  }
  return sessions.reverse(); // most recent first
}
