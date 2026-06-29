# cognee bridge

A standalone Python sidecar that turns screenpipe's raw capture into **cognee**
semantic memory — **without modifying screenpipe or the pClaw app**.

screenpipe stays the **source of truth** (capture + search). cognee becomes a
**derived semantic index**. This bridge is the only thing that knows what has been
processed.

```
screenpipe SQLite (read-only)        bridge (this)              cognee stores
  frames.id: …1062,1063,1064  ──►  cursor + reduce + cognify  ──►  graph + vectors
                                   (commit protocol)                     │
pClaw agent ──POST /recall──────────────────────────────────────────────┘
             (retrieval-only: cognee returns memory, pClaw's LLM answers)
```

## Why it's built this way
- **Reads screenpipe's SQLite directly, read-only** (`mode=ro`). `frames.id` is
  monotonic, so the cursor is exact and contiguous. (`/search` is time-based with
  no stable sort — fragile for exactly-once.) We never write to screenpipe's DB.
- **Reduce before cognify.** Raw OCR is ~8× redundant; we dedup near-identical
  frames and window them into "episodes", so `cognify()` runs over a handful of
  stable documents, not thousands of noisy rows. This is the cost lever.
- **Cloud models, free tier.** cognee is pointed at Google **Gemini** (LLM +
  embeddings) via LiteLLM — `gemini-2.5-flash` + `text-embedding-004`. Reduction
  keeps call volume low enough to stay within the free tier.
- **Retrieval-only recall.** `/recall` returns memory (CHUNKS/INSIGHTS, no LLM
  completion) so pClaw's own agent (Gemini) writes the final answer — one brain.

## Reliability: the commit protocol
The **cursor is the commit**. A batch is only "done" once the cursor advances, and
it advances *only* inside the same transaction that marks the run `COMPLETED`:

1. read cursor → 2. `begin_run` (RUNNING) → 3. feed cognee (add + cognify, with
retry/backoff) → 4. `complete_run` (advance cursor + COMPLETED, atomic).

- **Crash mid-run** → cursor untouched → next run reprocesses safely (cognee dedups
  unchanged content via `content_hash`/`pipeline_status`).
- **No missing batches** → single contiguous monotonic watermark, always ASC.
- **Poison batch** → after `BRIDGE_MAX_RETRIES`, it's recorded in the `failure`
  table and the cursor advances past it (`quarantine_and_advance`) so it can't
  block forever — skipped *loudly*, never silently, and replayable.
- **Crash detection** → stale `RUNNING` rows are marked `FAILED` on the next start.

All of this is observable via `GET /status` (cursor, lag, run log, quarantine).

## Setup
```bash
cd cognee-bridge
python -m venv .venv && . .venv/Scripts/activate    # (Windows: .venv\Scripts\activate)
pip install -r requirements.txt
cp .env.example .env        # then set SCREENPIPE_API_KEY + your Gemini key
```
cognee uses **Gemini** (cloud, free tier) via LiteLLM. In `.env` set the same
Gemini key for both the LLM and embeddings (cognee needs both, or the unset one
defaults to OpenAI):
```dotenv
LLM_PROVIDER=gemini
LLM_MODEL=gemini/gemini-2.5-flash
LLM_API_KEY=<your-gemini-key>
EMBEDDING_PROVIDER=gemini
EMBEDDING_MODEL=gemini/text-embedding-004
EMBEDDING_API_KEY=<your-gemini-key>
EMBEDDING_DIMENSIONS=768
```

## Run
```bash
python -m bridge run      # process new frames once, then exit
python -m bridge loop     # process on a schedule (BRIDGE_POLL_SECONDS)
python -m bridge serve    # HTTP API on 127.0.0.1:8765
python -m bridge status   # cursor / run / quarantine stats
```

## HTTP API (consumed by pClaw)
| Method | Path | Purpose |
|---|---|---|
| POST | `/recall` | `{query, top_k?, mode?}` → relevant memory (retrieval-only) |
| POST | `/run` | trigger one ingest batch |
| GET | `/status` | cursor, lag, recent runs, quarantined ranges |
| GET | `/health` | liveness |

pClaw wires `/recall` as the agent's `semantic_recall` tool; episodes carry a
`node_id` like `screenpipe:frames:1063-1098` so answers can cite — and pClaw can
fetch the exact text/screenshot from screenpipe `:3030`.

## Layout
- `bridge/config.py` — settings from env
- `bridge/state.py` — cursor + run log + quarantine (the commit protocol)
- `bridge/screenpipe.py` — read-only frame reader
- `bridge/reduce.py` — filter → dedup → window → episodes
- `bridge/ingest.py` — the run loop (retry / quarantine / commit)
- `bridge/recall.py` — retrieval-only cognee query
- `bridge/server.py` / `main.py` — HTTP API + CLI

## Status / limitations
- **Verified** (against the live DB): reader, cursor/commit protocol, reducer
  (500 frames → ~62 episodes). The cognee `add`/`cognify`/`search` calls require a
  cognee install + a running model to exercise.
- **Screen/OCR only** for now. Audio (`audio_transcriptions`) is a natural second
  stream with its own cursor — not yet wired.
- **Completion verification is best-effort** — we trust `cognify()` returning +
  idempotency. A stricter check would assert each episode's `node_set` exists.
- `node_set` / `cognify(datasets=...)` calls have version fallbacks; pin a cognee
  version once you settle on one.
