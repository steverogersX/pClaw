# pClaw

A private, local-first "memory" desktop app (Tauri + React + TypeScript). It
uses **screenpipe** as an invisible screen/audio capture backend, a
TypeScript **agent server** as the chat brain (Gemini, with Mistral fallback),
and an optional **cognee** sidecar for semantic (graph+vector) memory.

Ask it things like "what was I working on this morning" or "show me that
pricing page I looked at" — it searches your own local capture history and
answers with citations back to the exact app/screenshot, Perplexity-style.

## Architecture

```
[ screenpipe ]        screen/audio capture, OCR, own SQLite, REST API on :3030
      │ (read-only HTTP)
      ▼
[ agent server ]      Bun + Hono, :8770 — owns chat history (SQLite via Drizzle),
  (./agent)           tools (keyword_search / semantic_recall / get_frame),
                       LLM orchestration (Gemini primary, Mistral fallback), SSE streaming
      │
      ▼
[ pClaw frontend ]    Tauri + React, chat + timeline + settings UI.
                       Talks only to the agent server or screenpipe's REST API —
                       never touches a database directly.

[ cognee bridge ]      optional Python sidecar, :8765 — turns raw screenpipe
  (./cognee-bridge)    capture into semantic memory for the semantic_recall tool.
                       Not started by default; see cognee-bridge/README.md.
```

We never fork or modify screenpipe — only consume its REST API.

## Prerequisites

- Node 20+, [Bun](https://bun.sh), Rust (stable), WebView2 (preinstalled on Windows 11).
- A Gemini API key (free tier), and optionally a Mistral API key for fallback.

## Setup

```powershell
npm install
cd agent && bun install && cd ..
cp agent/.env.example agent/.env   # then set GEMINI_API_KEY (+ MISTRAL_API_KEY, optional)
```

## Run (dev)

```powershell
npm run tauri dev
```

This runs `dev:all` as Tauri's `beforeDevCommand`, which starts three things
together: the Vite dev server, the agent server (`:8770`), and screenpipe
itself (`:3030`, audio disabled). See [CLAUDE.md](./CLAUDE.md) for the
individual scripts if you want to run pieces separately, and for a full map
of the architecture, known issues, and conventions used in this codebase.

## Build a distributable

```powershell
npm run tauri build
```

## Layout

- `agent/` — the chat agent server (Bun + Hono + Vercel AI SDK). Owns
  `agent.db` (sessions/messages, including attachments and citations).
- `src/` — the React frontend (chat UI, timeline, settings).
- `src-tauri/` — the Tauri/Rust shell, including native app-icon extraction
  (`src-tauri/src/icons.rs`) used for citation/source chips.
- `cognee-bridge/` — optional Python sidecar for semantic memory (see its own
  README for setup and known limitations).

## More detail

[CLAUDE.md](./CLAUDE.md) is the maintained knowledge base for this repo —
architecture, every subsystem (citations, message actions, persistence, app
icons), and a running list of known issues and deliberate non-goals. Read it
before assuming something isn't implemented yet.
