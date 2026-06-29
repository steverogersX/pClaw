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
