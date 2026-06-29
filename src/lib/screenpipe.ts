// Thin wrapper around the screenpipe local backend.
//
// screenpipe runs as a separate backend process on the SAME machine and exposes
// a local REST API on http://localhost:3030. This app only READS from it via the
// official @screenpipe/browser SDK — it never captures or stores anything itself.
import { pipe, type ScreenpipeQueryParams, type ContentItem } from "@screenpipe/browser";

export const SCREENPIPE_BASE = "http://localhost:3030";

/** Returns true if the screenpipe backend is running and reachable. */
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

/** Query captured screen/audio history. Thin pass-through to the SDK. */
export async function search(params: ScreenpipeQueryParams): Promise<ContentItem[]> {
  const res = await pipe.queryScreenpipe(params);
  return res?.data ?? [];
}

export type { ContentItem, ScreenpipeQueryParams };
