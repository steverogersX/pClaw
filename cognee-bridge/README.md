# cognee bridge (placeholder)

A standalone Python sidecar that turns screenpipe's raw capture into cognee
semantic memory — **without touching screenpipe or this Tauri app**.

Planned loop:

1. Poll `http://localhost:3030/search` with a moving `startTime` cursor.
2. Filter (importance/app), dedup near-identical OCR text.
3. Summarize a session/window into one "episode" document.
4. `cognee.add(episode)` + `cognee.cognify()`.
5. Persist the cursor; run on idle/schedule.

Cost control: use a **local LLM (Ollama)** for cognify and **local embeddings**
so 24/7 capture doesn't run up API bills. Ingest summaries, never the raw firehose.

Not implemented yet — scaffolded as a separate process to keep capture, UI, and
memory cleanly decoupled.
