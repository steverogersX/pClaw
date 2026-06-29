# pClaw

A custom desktop app (Tauri + React + TypeScript) that uses **screenpipe** as an
invisible capture/storage backend and adds a **cognee** semantic-memory layer on top.

## Architecture

```
[ screenpipe backend ]      captures screen + audio, OCR, stores to its own SQLite,
   (installed separately)   serves a local REST API on http://localhost:3030
          │  :3030
          ▼
[ pClaw  (this app) ]        Tauri desktop UI. Reads/queries only, via @screenpipe/browser.
          │                  Never captures or stores anything itself.
          ▼
[ cognee bridge ]            (./cognee-bridge) optional Python sidecar that polls the
                             screenpipe API, filters/dedups/summarizes, then cognify()s
                             into cognee's graph+vector stores for semantic recall.
```

We do **not** fork or modify screenpipe. We only consume its SDK/API.

## Prerequisites

- Node 20+, Rust (stable), and WebView2 (preinstalled on Windows 11).
- The **screenpipe backend must be running** on the same machine:
  ```powershell
  npx -y screenpipe@latest record
  ```
  Verify: `curl http://localhost:3030/health`

## Run the app (dev)

```powershell
npm install
npm run tauri dev
```

The window shows a live screenpipe health badge and a search box that queries your
captured OCR + audio history through the SDK.

## Build a distributable

```powershell
npm run tauri build
```

## Layout

- `src/lib/screenpipe.ts` — thin client over the screenpipe SDK (health + search).
- `src/App.tsx` — UI (status badge + search).
- `src-tauri/` — Rust shell (window, bundling). Untouched scaffold so far.
- `cognee-bridge/` — placeholder for the Python cognee ingestion sidecar.

## Notes / open items

- **CORS:** the SDK fetches `localhost:3030` from the Tauri webview. If the backend
  rejects the webview origin, route the calls through Rust (`reqwest` + a Tauri
  command) instead of calling from the frontend.
- **cognee cost control:** ingest curated/summarized "episodes" (not the raw OCR
  firehose), and point cognee at a local LLM (Ollama) + local embeddings.
