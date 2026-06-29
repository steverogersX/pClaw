"""Turn a raw batch of OCR frames into a few deduped, windowed "episodes".

This is the cost lever: screenpipe OCR is hugely repetitive (the same screen
captured every second). We dedup near-identical frames, split into time windows,
and emit one episode document per window — so cognify() runs over a handful of
stable documents instead of thousands of noisy rows.
"""
from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import datetime, timedelta
from difflib import SequenceMatcher

from .config import settings
from .screenpipe import Frame

_WS = re.compile(r"\s+")
_NEAR_DUP_RATIO = 0.90


@dataclass
class Episode:
    node_id: str          # deterministic → idempotent: "screenpipe:frames:1063-1098"
    frame_from: int
    frame_to: int
    start_ts: str
    end_ts: str
    apps: list[str]
    text: str


def _normalize(text: str) -> str:
    return _WS.sub(" ", text).strip().lower()


def _parse_ts(ts: str) -> datetime | None:
    # screenpipe timestamps can carry nanosecond precision (9 digits) which
    # datetime.fromisoformat rejects — trim the fractional part to microseconds.
    cleaned = re.sub(r"(\.\d{6})\d+", r"\1", ts)
    try:
        return datetime.fromisoformat(cleaned)
    except ValueError:
        return None


def _passes_filter(frame: Frame) -> bool:
    app = frame.app.lower()
    if any(ignored.lower() in app for ignored in settings.ignored_apps):
        return False
    return len(_normalize(frame.text)) >= settings.min_text_len


def _split_windows(frames: list[Frame]) -> list[list[Frame]]:
    gap = timedelta(minutes=settings.window_gap_min)
    windows: list[list[Frame]] = []
    current: list[Frame] = []
    prev_ts: datetime | None = None
    prev_app: str | None = None

    for f in frames:
        ts = _parse_ts(f.timestamp)
        boundary = (
            prev_ts is not None
            and ts is not None
            and (ts - prev_ts > gap or f.app != prev_app)
        )
        if boundary and current:
            windows.append(current)
            current = []
        current.append(f)
        prev_ts, prev_app = ts, f.app
    if current:
        windows.append(current)
    return windows


def _dedup(frames: list[Frame]) -> list[Frame]:
    """Drop frames whose text is near-identical to the last kept one."""
    kept: list[Frame] = []
    last_norm = ""
    for f in frames:
        norm = _normalize(f.text)
        if last_norm and SequenceMatcher(None, last_norm, norm).ratio() >= _NEAR_DUP_RATIO:
            continue
        kept.append(f)
        last_norm = norm
    return kept


def _build_episode(frames: list[Frame]) -> Episode:
    apps = sorted({f.app for f in frames if f.app})
    body = "\n\n".join(f.text.strip() for f in frames)
    header = (
        f"[screen activity {frames[0].timestamp} → {frames[-1].timestamp}; "
        f"apps: {', '.join(apps) or 'unknown'}]"
    )
    return Episode(
        node_id=f"screenpipe:frames:{frames[0].id}-{frames[-1].id}",
        frame_from=frames[0].id,
        frame_to=frames[-1].id,
        start_ts=frames[0].timestamp,
        end_ts=frames[-1].timestamp,
        apps=apps,
        text=f"{header}\n{body}",
    )


def reduce_frames(frames: list[Frame]) -> list[Episode]:
    filtered = [f for f in frames if _passes_filter(f)]
    episodes: list[Episode] = []
    for window in _split_windows(filtered):
        deduped = _dedup(window)
        if deduped:
            episodes.append(_build_episode(deduped))
    return episodes
