"""Read-only reader over screenpipe's SQLite.

screenpipe's `/search` API is time-based (no frame_id filter, no stable sort), which
makes exactly-once cursoring fragile. `frames.id` is monotonic, so we read the DB
directly in read-only mode (`mode=ro`) — we never write to screenpipe's database.

OCR / accessibility text lives in `frames.full_text`.
"""
from __future__ import annotations

import sqlite3
from dataclasses import dataclass

from .config import settings


@dataclass
class Frame:
    id: int
    timestamp: str
    app: str
    window: str
    url: str
    text: str


def _connect() -> sqlite3.Connection:
    con = sqlite3.connect(f"file:{settings.screenpipe_db}?mode=ro", uri=True)
    con.row_factory = sqlite3.Row
    return con


def fetch_frames(after_id: int, limit: int) -> list[Frame]:
    """New OCR frames strictly after `after_id`, oldest first (contiguous, ASC)."""
    con = _connect()
    try:
        rows = con.execute(
            """
            SELECT id, timestamp,
                   COALESCE(app_name, '')    AS app,
                   COALESCE(window_name, '') AS window,
                   COALESCE(browser_url, '') AS url,
                   COALESCE(NULLIF(full_text, ''), accessibility_text, '') AS text
            FROM frames
            WHERE id > ?
              AND COALESCE(NULLIF(full_text, ''), accessibility_text, '') <> ''
            ORDER BY id ASC
            LIMIT ?
            """,
            (after_id, limit),
        ).fetchall()
    finally:
        con.close()
    return [
        Frame(
            id=r["id"], timestamp=str(r["timestamp"]), app=r["app"],
            window=r["window"], url=r["url"], text=r["text"],
        )
        for r in rows
    ]


def max_frame_id() -> int:
    """Newest frame id in screenpipe — used to report ingestion lag."""
    con = _connect()
    try:
        row = con.execute("SELECT MAX(id) AS m FROM frames").fetchone()
        return int(row["m"]) if row and row["m"] is not None else 0
    finally:
        con.close()
