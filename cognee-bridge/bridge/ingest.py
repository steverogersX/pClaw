"""The ingest run: pull → reduce → feed cognee → commit, with proper error
handling.

Error policy (the cursor never advances unless data is genuinely handled):
  - 429 rate limit   → exponential backoff + retry (tenacity). If still failing,
                       PAUSE: cursor stays, retried next tick. Never skipped.
  - 401/403 auth     → FATAL config error. cursor stays, surfaced loudly. Never skipped.
  - 5xx / network    → transient. cursor stays, retried next tick. Never skipped.
  - anything else    → treated as poison for that batch → quarantine + advance
                       (the only case that skips, and it's recorded).
"""
from __future__ import annotations

import logging

from tenacity import (
    before_sleep_log,
    retry,
    retry_if_exception,
    stop_after_attempt,
    wait_random_exponential,
)

from .config import settings
from .reduce import Episode, reduce_frames
from .schemas import ApiError
from .screenpipe import fetch_frames, max_frame_id
from .state import State

log = logging.getLogger("bridge.ingest")


# --- error classification -------------------------------------------------
def _status_of(exc: Exception) -> int | None:
    for attr in ("status_code", "code", "http_status"):
        val = getattr(exc, attr, None)
        if isinstance(val, int):
            return val
    return None


def _is_rate_limit(exc: BaseException) -> bool:
    if _status_of(exc) == 429:
        return True
    name = type(exc).__name__.lower()
    text = str(exc).lower()
    return (
        "ratelimit" in name
        or "429" in text
        or "rate limit" in text
        or "resource_exhausted" in text
        or "quota" in text
    )


def _is_auth_error(exc: Exception) -> bool:
    if _status_of(exc) in (401, 403):
        return True
    name = type(exc).__name__.lower()
    text = str(exc).lower()
    return (
        "authentication" in name
        or "permission" in name
        or "api key not valid" in text
        or "unauthorized" in text
        or "permission denied" in text
    )


def _is_transient(exc: Exception) -> bool:
    code = _status_of(exc)
    if code is not None and code >= 500:
        return True
    text = str(exc).lower()
    name = type(exc).__name__.lower()
    return (
        "timeout" in name
        or "timeout" in text
        or "connection" in text
        or "temporarily unavailable" in text
        or "503" in text
        or "502" in text
        # filesystem / vector-store IO problems are infra, not data poison →
        # defer (keep the cursor) rather than skip the batch
        or "lance error" in text
        or "os error" in text
        or "failed to persist" in text
        or "failed to shutdown" in text
    )


# --- feeding cognee -------------------------------------------------------
async def _do_feed(episodes: list[Episode]) -> None:
    """The actual cognee calls. Imported lazily so the rest of the bridge works
    without cognee installed.

    `add` only loads raw text (no LLM). `cognify` builds the graph via the LLM,
    so that's the only step that can be rate-limited. On a 429 from the primary
    LLM we switch to the fallback (Mistral) and retry once; the switch is sticky
    for the rest of the session so we don't re-hit the exhausted primary every
    batch. If the fallback is also rate-limited, the error propagates to the
    run's error handler (pause, cursor stays)."""
    import cognee

    from . import cognee_setup

    cognee_setup.configure()
    for ep in episodes:
        try:
            await cognee.add(ep.text, dataset_name=settings.dataset, node_set=[ep.node_id])
        except TypeError:
            await cognee.add(ep.text, dataset_name=settings.dataset)

    async def _cognify() -> None:
        try:
            await cognee.cognify(datasets=[settings.dataset])
        except TypeError:
            await cognee.cognify()

    try:
        await _cognify()
    except Exception as exc:  # noqa: BLE001 — only rate-limit triggers fallback
        if _is_rate_limit(exc) and cognee_setup.active() == "primary" and cognee_setup.has_fallback():
            log.warning(
                "cognify rate-limited on %s — falling back to %s",
                settings.llm_model,
                settings.fallback_llm_model,
            )
            cognee_setup.use_fallback()
            await _cognify()
        else:
            raise


@retry(
    retry=retry_if_exception(_is_rate_limit),  # backoff ONLY on 429
    wait=wait_random_exponential(multiplier=1, max=60),
    stop=stop_after_attempt(settings.max_retries),
    before_sleep=before_sleep_log(log, logging.WARNING),
    reraise=True,
)
async def _feed(episodes: list[Episode]) -> None:
    await _do_feed(episodes)


# --- the run --------------------------------------------------------------
async def run_once(state: State) -> dict:
    state.recover_stale_runs()

    cursor = state.get_cursor()
    frames = fetch_frames(cursor, settings.batch_size)
    if not frames:
        return {"status": "idle", "cursor": cursor, "lag": max(max_frame_id() - cursor, 0)}

    cursor_to = frames[-1].id
    episodes = reduce_frames(frames)
    run_id = state.begin_run(cursor, cursor_to)

    if episodes:
        try:
            await _feed(episodes)
        except Exception as exc:  # noqa: BLE001 — classified below
            return _handle_failure(state, run_id, cursor, cursor_to, exc)

    state.complete_run(run_id, cursor_to, rows_in=len(frames), episodes_out=len(episodes))
    log.info("run %s committed %s frames → %s episodes (cursor → %s)",
             run_id, len(frames), len(episodes), cursor_to)
    return {
        "status": "completed", "run_id": run_id, "from": cursor, "to": cursor_to,
        "rows": len(frames), "episodes": len(episodes),
    }


def _handle_failure(state: State, run_id: int, cursor: int, cursor_to: int, exc: Exception) -> dict:
    if _is_auth_error(exc):
        # fatal config problem — do NOT skip data; leave cursor for a retry once fixed
        state.fail_run(run_id, f"auth error: {exc}")
        log.error("FATAL auth error — check LLM_API_KEY. Cursor NOT advanced. %s", exc)
        return {"status": "auth_error", "from": cursor, "to": cursor_to, "error": str(exc)}

    if _is_rate_limit(exc):
        # exhausted backoff — pause, retry next tick, cursor stays
        state.fail_run(run_id, f"rate limited after backoff: {exc}")
        log.warning("rate limited after backoff — pausing. Cursor NOT advanced.")
        return {"status": "rate_limited", "from": cursor, "to": cursor_to}

    if _is_transient(exc):
        # infra blip — defer to next tick, cursor stays
        state.fail_run(run_id, f"transient error: {exc}")
        log.warning("transient error — deferring. Cursor NOT advanced. %s", exc)
        return {"status": "deferred", "from": cursor, "to": cursor_to, "error": str(exc)}

    # genuine poison: skip this batch (recorded) so it can't block forever
    state.quarantine_and_advance(run_id, cursor + 1, cursor_to, str(exc), settings.max_retries)
    log.error("batch %s-%s quarantined: %s", cursor + 1, cursor_to, exc)
    return {"status": "quarantined", "from": cursor, "to": cursor_to, "error": str(exc)}


async def drain(state: State, max_runs: int = 100) -> list[dict]:
    """Process batches until nothing advances. Continues only when the cursor moved
    (completed/quarantined); stops on idle, rate-limit, transient, or auth errors."""
    results: list[dict] = []
    for _ in range(max_runs):
        result = await run_once(state)
        results.append(result)
        if result["status"] not in ("completed", "quarantined"):
            break
    return results
