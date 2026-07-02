# pClaw — project knowledge for Claude Code

pClaw is a private, local-first "memory" desktop app. It uses **screenpipe** as an
invisible screen/audio capture backend, an in-house **TypeScript agent server**
(mimicking opencode's patterns) as the chat brain, and an optional **cognee**
Python sidecar for semantic (graph+vector) memory on top of screenpipe's raw
capture. Frontend is **Tauri + React + TypeScript**, styled with **shadcn/ui**
and Tailwind v4, Notion-style aesthetic (warm neutrals, restrained blue accent).

This file is the up-to-date map of what exists, how the pieces fit, and the
non-obvious gotchas that cost real debugging time. Read it before assuming
something isn't built yet — a lot has shipped in this repo already.

## Architecture

```
[ screenpipe ]  screen/audio capture, OCR, own SQLite, REST API on :3030
     │ (read-only HTTP: /search, /frames/:id, /data/*)
     ▼
[ agent server ] (./agent, Bun + Hono)  :8770
  - owns chat history (SQLite via Drizzle, ./agent/agent.db)
  - tools: keyword_search, semantic_recall, get_frame  → screenpipe / cognee-bridge
  - LLM: Gemini primary, Mistral fallback (Vercel AI SDK)
  - SSE streaming to the frontend
     │
     ▼
[ pClaw frontend ] (Tauri + React)  :1420 (tauri dev) / :5173 (plain vite)
  - chat UI, timeline UI, settings — all data via the agent server or
    screenpipe's REST API directly (never touches any DB from the client)
  - native app icons via a Tauri Rust command (src-tauri/src/icons.rs)

[ cognee bridge ] (./cognee-bridge, Python, optional)  :8765
  - polls screenpipe, dedups/reduces into episodes, cognify()s into cognee's
    graph+vector store, exposes /recall for the agent's semantic_recall tool
  - NOT started by `npm run dev:all` right now (deliberately excluded — see
    "cognee bridge: known problems" below). Run manually: `npm run dev:cognee`.
```

We never fork/modify screenpipe — only consume its REST API / SDK. The
frontend never reads any database directly; it only talks to the agent
server (which owns `agent.db`) or screenpipe's own REST API.

## Running everything

```powershell
npm install
npm run tauri dev        # runs dev:all (web + agent + screenpipe) as beforeDevCommand
```

Scripts (root `package.json`):
- `npm run dev` — Vite only.
- `npm run dev:agent` — the agent server (`cd agent && bun run src/index.ts`), port 8770.
- `npm run dev:screenpipe` — `npx -y screenpipe@latest record --disable-audio`, port 3030.
- `npm run dev:all` — web + agent + screenpipe via `concurrently` (this is what `tauri dev` invokes).
- `npm run dev:cognee` — the cognee bridge (`cd cognee-bridge && .venv\Scripts\python.exe -m bridge serve`), port 8765. **Not** part of `dev:all`.

Agent env: `agent/.env` (gitignored, copy from `agent/.env.example`) — `GEMINI_API_KEY`,
`MISTRAL_API_KEY`, `SCREENPIPE_API_KEY`, `SCREENPIPE_URL`, `BRIDGE_URL`, `PORT`.
Cognee bridge env: `cognee-bridge/.env` (gitignored, copy from `.env.example`).
**Never commit real API keys** — they've been pasted in chat during development
and must only ever land in these gitignored `.env` files.

## Directory layout

```
agent/src/
  server.ts              Hono app: /health, /chat, /sessions*, regenerate, edit
  session/
    llm.ts                chat() — the model loop, tool wiring, citation numbering, fallback
    store.ts               Drizzle + bun:sqlite store (sessions, messages, migrations)
    schema.ts               Drizzle table defs (sessions, messages incl. attachments/citations JSON cols)
    message.ts, citation.ts, error.ts, overflow.ts (windowing), compaction.ts, session.ts
  tool/
    tool.ts                Tool.define — opencode-style uniform {title, metadata, output, attachments}
    search.ts, recall.ts, frame.ts   keyword_search / semantic_recall / get_frame
    http.ts                 fetchWithTimeout — ctx.abort + AbortSignal.timeout(20s) combined
    truncate.ts, registry.ts, task.ts
  provider/llm.ts          primaryModel() (Gemini) / fallbackModel() (Mistral)

cognee-bridge/bridge/       Python sidecar (see cognee-bridge/README.md — separately maintained)

src/
  lib/agent.ts             FE client: streamChat, regenerateSession, editMessage, session CRUD, SSE parsing
  lib/screenpipe.ts        FE client straight to screenpipe (settings/storage/timeline), + fetchTimeline()
  lib/native-icon.ts       invoke("get_app_icon") wrapper, isTauri()-gated
  hooks/use-chat.ts        UIMessage state machine: send/openSession/newChat/retry/regenerate/editMessage/stop
  components/chat/         chat-thread (message rendering + actions), markdown.tsx (Streamdown),
                           citation.tsx (citation chip + hover card), source-badge.tsx (icon resolution),
                           chat-sidebar.tsx (paginated session list, rename/delete)
  components/home/memory-timeline.tsx   real screenpipe-backed "today" timeline

src-tauri/src/icons.rs     get_app_icon Tauri command — native OS icon extraction (Windows now)
```

## Key subsystems and how they actually work

### Chat persistence
Agent server owns everything in `agent/agent.db` (Drizzle + bun:sqlite). Sessions
and messages tables; messages carry optional `attachments` and `citations` JSON
columns. **Schema migrations are inline**: `store.ts`'s `bootstrap()` does
`CREATE TABLE IF NOT EXISTS` plus `PRAGMA table_info` checks + `ALTER TABLE ADD
COLUMN` for columns added after the table already existed in someone's local
`agent.db`. Follow this pattern for any future column additions — don't assume
a fresh DB.

**Drizzle gotcha**: in a correlated subquery built with the `sql` template tag,
reference the outer table by **literal name** (e.g. `sessions.id`) — interpolating
`${sessions.id}` emits a bare `"id"` that SQLite resolves against the *inner*
table instead, silently producing wrong (usually zero) results. Cost real
debugging time once already (`listSessions()`'s message-count subquery).

### Citations (Perplexity/Google-AI-Mode style)
- `keyword_search` results are numbered globally per answer (`llm.ts`, deterministic
  — not model-invented) and returned to the model with a `cite` field.
- The model is instructed (`agent/prompt/memory.txt`, `tool/search.txt`) to write
  `[n](#cite-n)` right after a claim; multiple sources on one claim → adjacent
  links with no space, e.g. `[1](#cite-1)[2](#cite-2)`.
- `#cite-n` (a `#`-fragment, not a custom URL scheme) was chosen specifically
  because markdown URL sanitizers never strip `#`-fragments — a custom scheme
  like `citation:1` risks being silently blocked.
- FE (`markdown.tsx`) merges adjacent citation links into one (`#cite-1,2`)
  before Streamdown parses them, so they render as **one** Perplexity-style
  chip (first source's icon + a `+N` badge) instead of two separate ones —
  see `mergeCitationGroups()`.
- `semantic_recall` results **do not** have citation numbers yet — deferred.
  Its bridge output only carries `{text, source}` where `source` is a frame
  *range* string (`screenpipe:frames:X-Y`), no `app_name`/`timestamp`/single
  `frame_id`. Fixing this means either resolving a representative frame's
  metadata at cite-time, or (better) having the bridge's `reduce.py` carry
  `app_name`/`timestamp` through into `/recall`'s response. Not started.

### Message actions (copy / regenerate / edit / stop)
- **Copy**: client-side, `navigator.clipboard.writeText`.
- **Regenerate**: only offered on the *last* assistant message. Server deletes
  that message row and re-runs `chat()` over the same history
  (`POST /sessions/:id/regenerate`). Client-side truncates local state and
  streams into a fresh placeholder.
- **Edit** (user messages): `POST /sessions/:id/messages/:messageId/edit`.
  Server deletes the edited message **and everything after it**
  (`store.deleteMessagesFrom`, by `created_at >=`) — no conversation branching
  exists, so this is destructive, ChatGPT-style.
- **Stop**: wired end-to-end, not just a client-side stream detach. Hono's
  `c.req.raw.signal` (the standard `Request`'s AbortSignal, fires on client
  disconnect) is threaded into `chat()`'s internal `AbortController`, which
  already drives `streamText`'s `abortSignal` and every tool's `ctx.abort`.
  A user-initiated stop is treated as a **clean completion, not an error**
  (`llm.ts`: `if (error?.name === "AbortedError") error = undefined`) — partial
  text is kept and persisted normally; a stop before any text arrived persists
  nothing (`runAndPersist` skips the empty case). `agent.ts`'s `postStream`
  swallows `AbortError` silently on the client side too (no error card).
- All three server routes (`/chat`, `/regenerate`, `/edit`) share one
  `runAndPersist(stream, sessionID, history, signal)` helper in `server.ts`.

### App/source icons
`SourceIcon` (`source-badge.tsx`) resolution order:
1. **Browser captures** (has `sourceUrl`): fetch `https://<domain>/favicon.ico`
   **directly from the site itself** — deliberately not a third-party favicon
   proxy (Google/DDG), because this is a local-memory app and shouldn't leak
   visited domains to a third party. Best-effort: fails silently to step 3 if
   the site doesn't serve favicon at that conventional path.
2. **Native apps**: `getNativeAppIcon()` (`lib/native-icon.ts`) → Tauri command
   `get_app_icon` (`src-tauri/src/icons.rs`) → Windows registry lookup (App
   Paths first, then Uninstall-entries `DisplayName` substring match →
   `DisplayIcon`) → `windows-icons` crate extracts the real PNG. **Only works
   inside the actual Tauri window** (`isTauri()` guard) — a plain browser tab
   (`npm run dev` opened in Chrome) always falls through to step 3.
   macOS/Linux are stubbed to `None` for now (Windows-first, matches current dev
   machine; screenpipe's own `icons.rs` has the pattern for the other two OSes
   if/when needed).
3. Generic lucide icon, matched by regex against the app name (browsers→Globe,
   editors→Code2, `slack|teams|discord|zoom|meet`→MessageSquare, etc.) — these
   are **category placeholders, not real logos**.

### Tool timeouts
Every tool that calls out to screenpipe or the cognee bridge
(`search.ts`, `recall.ts`, `frame.ts`) uses `fetchWithTimeout` (`tool/http.ts`):
combines the caller's `ctx.abort` with a hard `AbortSignal.timeout(20_000)` via
`AbortSignal.any`. This exists because a saturated/hung cognee bridge used to
hang the entire chat turn indefinitely — now it fails fast and the model falls
back to another tool (e.g. `keyword_search` when `semantic_recall` times out).

## cognee bridge: known problems (unresolved, documented so they aren't re-discovered)

The bridge's own README (`cognee-bridge/README.md`) covers its design; these
are runtime issues found while testing it in this session, **not yet fixed**:

1. **Gemini free tier is 20 requests/day** for `gemini-2.5-flash`. The ingest
   loop burns through this fast, and `cognify()` makes far more than 20 LLM
   calls per batch (one per chunk for graph extraction) — so Gemini-as-primary
   is close to permanently exhausted. This is the root cause of most cognee
   flakiness observed.
2. **cognee's own retry policy floors at ~240s wall-clock**
   (`stop_after_attempt(2) & stop_after_delay(240)` — the `&` means BOTH must
   hold) before a rate-limit error even propagates far enough for a fallback
   to kick in. A fast-fail monkeypatch exists but is not fully proven under
   load: `cognee_setup._patch_llm_retry()` replaces `retry_config.llm_retry_stop_condition`
   with `stop_after_attempt(2)` only.
3. **cognee's native `fallback_model`/`fallback_api_key` config is for content-policy
   violations only** (`GenericAPIAdapter.acreate_structured_output`) — it explicitly
   re-raises rate-limit errors instead of falling back. There is **no built-in
   rate-limit fallback in cognee**; a Mistral fallback had to be built at the
   bridge level (`cognee_setup.py`: `use_primary()`/`use_fallback()`, called
   from `ingest.py`'s `_do_feed` on a caught rate-limit).
4. **cognee's Mistral adapter (`MistralAdapter`) is broken** in the installed
   version — `AttributeError: 'X' object has no attribute 'choices'` on every
   call, because it mishandles instructor's parsed return value. Workaround:
   route Mistral through provider `"custom"` instead of `"mistral"` (litellm
   still dispatches the `mistral/...` model prefix correctly; the
   `GenericAPIAdapter` handles instructor's return value correctly where
   `MistralAdapter` doesn't).
5. **`mistralai` must be pinned to `>=1,<2`** in the bridge venv. The 2.x line
   dropped the top-level `Mistral` export that both cognee and `instructor`
   expect (`from mistralai import Mistral`), which breaks import entirely.
6. **cognee's 30s LLM connection pre-flight** (inside `add()`, not `cognify()`)
   means `add()` isn't actually LLM-free like the code comments used to claim.
   `COGNEE_SKIP_CONNECTION_TEST=true` disables it so `add()` stays LLM-free and
   the real 429 surfaces from `cognify()` where the fallback can catch it.
7. **Orphaned graph-DB worker processes**: cognee 1.2.2 runs its kuzu/ladybug
   graph DB in a `multiprocessing` worker subprocess
   (`cognee_db_workers/kuzu_worker.py`). Killing the bridge's main PID without
   killing the process **tree** leaves these workers alive, holding the
   single-connection graph DB lock forever — every subsequent recall/cognify
   then hangs or fails with `Could not set lock on file (Error: 33)`. **Always
   tree-kill the bridge** (`taskkill /T /F /PID <pid>` on Windows), never just
   the parent PID.
8. **Batch size matters for responsiveness**: `BRIDGE_BATCH_SIZE=500` (the old
   default) means a single tick can churn through hundreds of failing Gemini
   calls before a 429 ever reaches the fallback logic, during which the bridge
   is unresponsive to `/recall`. Smaller batches (`25`) were tried but not
   fully validated as a complete fix — the interaction between batch size,
   cognee's internal retry, and the fast-fail patch needs more testing.
9. **Open decision, not yet made**: given issue #1, whether cognee's primary
   engine should be Mistral instead of Gemini, or whether to drop graph
   extraction entirely (vector-only ingest, no LLM cost at all, no knowledge
   graph) is still undecided. See conversation history for the tradeoffs if
   revisiting this.

**Net effect**: the Mistral fallback plumbing is built and was proven to work
in isolation (`cognify()` succeeded on Mistral via the `custom` provider route),
but Gemini-as-primary makes it fire on nearly every tick, and cognee's own
internal retry/timeout behavior makes that expensive. This is why the bridge
is deliberately **not** part of `npm run dev:all` right now.

## Conventions / hard rules

- **Mimic opencode's approach for agent/tool/session/streaming/error work.**
  This is a standing rule from prior sessions (also in the user's persistent
  memory) — when extending the agent server, look at what opencode does
  (uniform `Tool.define` result shape, central truncation, named error unions
  with `isRetryable`, session-scoped SSE streaming) rather than inventing a new
  pattern.
- **Never clone `screenpipe` or `opencode` repos.** Read their source via
  `WebFetch`/`gh api` (raw GitHub URLs, code search) — cloning has been
  explicitly forbidden multiple times.
- **No comments unless the WHY is genuinely non-obvious.** Default to none;
  this has been corrected multiple times when comments crept in describing
  *what* code does rather than a hidden constraint or design reason.
- **API keys only ever go in gitignored `.env` files**, never committed, even
  though they get pasted directly in chat during setup.
- The frontend **never** touches a database directly — always through the
  agent server's HTTP API (sessions/messages/citations/attachments) or
  screenpipe's own REST API. Rust/Tauri is for OS-level concerns (native icon
  extraction) — not a detour around the agent server for data it already owns.

## What's NOT built yet (don't assume otherwise)

- No conversation branching (edit/regenerate are destructive — see above).
- `semantic_recall` citations (deferred — see Citations section).
- Native app icons on macOS/Linux (Windows-only Rust implementation so far).
- cognee bridge is not part of the default dev startup and has the unresolved
  issues listed above.
- No automated test suite for the agent server or frontend as of this writing
  — verification has been manual (curl against live endpoints, `tsc --noEmit`,
  `cargo check`, `vite build`).
