import { invoke, isTauri } from "@tauri-apps/api/core";

// In-memory cache — the Rust side already caches per app_name, this just avoids
// an IPC round-trip for every re-render of the same badge.
const cache = new Map<string, string | null>();

/** Real Windows/macOS/Linux app icon as a data URL, resolved via the Tauri
 * `get_app_icon` command. Returns null outside Tauri (plain browser dev) or
 * when the OS can't resolve the app. */
export async function getNativeAppIcon(appName: string): Promise<string | null> {
  if (!appName || !isTauri()) return null;
  const key = appName.toLowerCase();
  if (cache.has(key)) return cache.get(key)!;

  try {
    const base64 = await invoke<string | null>("get_app_icon", { appName });
    const url = base64 ? `data:image/png;base64,${base64}` : null;
    cache.set(key, url);
    return url;
  } catch {
    cache.set(key, null);
    return null;
  }
}
