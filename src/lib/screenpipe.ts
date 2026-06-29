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
