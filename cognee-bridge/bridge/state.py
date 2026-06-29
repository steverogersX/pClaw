"""Bridge-owned durable state: the cursor, the run log, and the quarantine.

This is the heart of the reliability story. The cursor is the *commit*: a batch is
only "done" once the cursor advances, and it advances only inside the same
transaction that marks the run COMPLETED. A crash mid-run leaves the cursor where
it was, so the next run safely reprocesses (idempotency in cognee makes that a
no-op for unchanged content).
"""
from __future__ import annotations

import sqlite3
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Iterator

CURSOR_NAME = "screenpipe_frame"
STALE_RUN_SECONDS = 1800  # a RUNNING row older than this is treated as a crash


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


@dataclass
class RunRow:
    id: int
    cursor_from: int
    cursor_to: int
    rows_in: int
    episodes_out: int
    status: str
    error: str | None
    started_at: str
    finished_at: str | None


class State:
    def __init__(self, path: str):
        self._conn = sqlite3.connect(path, check_same_thread=False)
        self._conn.row_factory = sqlite3.Row
        self._conn.execute("PRAGMA journal_mode=WAL")
        self._migrate()

    def _migrate(self) -> None:
        self._conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS cursor (
                name       TEXT PRIMARY KEY,
                frame_id   INTEGER NOT NULL DEFAULT 0,
                updated_at TEXT
            );
            CREATE TABLE IF NOT EXISTS ingest_run (
                id           INTEGER PRIMARY KEY AUTOINCREMENT,
                cursor_from  INTEGER NOT NULL,
                cursor_to    INTEGER NOT NULL,
                rows_in      INTEGER NOT NULL DEFAULT 0,
                episodes_out INTEGER NOT NULL DEFAULT 0,
                status       TEXT NOT NULL,            -- RUNNING | COMPLETED | FAILED
                error        TEXT,
                started_at   TEXT NOT NULL,
                finished_at  TEXT,
                heartbeat    TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS failure (
                id          INTEGER PRIMARY KEY AUTOINCREMENT,
                frame_from  INTEGER NOT NULL,
                frame_to    INTEGER NOT NULL,
                reason      TEXT,
                attempts    INTEGER NOT NULL,
                created_at  TEXT NOT NULL
            );
            """
        )
        self._conn.execute(
            "INSERT OR IGNORE INTO cursor(name, frame_id, updated_at) VALUES (?, 0, ?)",
            (CURSOR_NAME, _now()),
        )
        self._conn.commit()

    # --- cursor -----------------------------------------------------------
    def get_cursor(self) -> int:
        row = self._conn.execute(
            "SELECT frame_id FROM cursor WHERE name = ?", (CURSOR_NAME,)
        ).fetchone()
        return int(row["frame_id"]) if row else 0

    # --- run lifecycle (the commit protocol) ------------------------------
    def begin_run(self, cursor_from: int, cursor_to: int) -> int:
        now = _now()
        cur = self._conn.execute(
            """INSERT INTO ingest_run
               (cursor_from, cursor_to, status, started_at, heartbeat)
               VALUES (?, ?, 'RUNNING', ?, ?)""",
            (cursor_from, cursor_to, now, now),
        )
        self._conn.commit()
        return int(cur.lastrowid)

    def complete_run(
        self, run_id: int, cursor_to: int, rows_in: int, episodes_out: int
    ) -> None:
        """Advance the cursor AND mark the run done in one atomic transaction."""
        now = _now()
        with self._txn():
            self._conn.execute(
                "UPDATE cursor SET frame_id = ?, updated_at = ? WHERE name = ?",
                (cursor_to, now, CURSOR_NAME),
            )
            self._conn.execute(
                """UPDATE ingest_run
                   SET status='COMPLETED', rows_in=?, episodes_out=?,
                       finished_at=?, heartbeat=?
                   WHERE id=?""",
                (rows_in, episodes_out, now, now, run_id),
            )

    def fail_run(self, run_id: int, error: str) -> None:
        now = _now()
        self._conn.execute(
            "UPDATE ingest_run SET status='FAILED', error=?, finished_at=?, heartbeat=? WHERE id=?",
            (error[:2000], now, now, run_id),
        )
        self._conn.commit()

    def heartbeat(self, run_id: int) -> None:
        self._conn.execute(
            "UPDATE ingest_run SET heartbeat=? WHERE id=?", (_now(), run_id)
        )
        self._conn.commit()

    def recover_stale_runs(self) -> int:
        """Mark crashed RUNNING runs as FAILED. The cursor was never advanced for
        them, so the next run reprocesses their range — nothing is lost."""
        cutoff = datetime.now(timezone.utc).timestamp() - STALE_RUN_SECONDS
        stale = [
            r["id"]
            for r in self._conn.execute(
                "SELECT id, heartbeat FROM ingest_run WHERE status='RUNNING'"
            ).fetchall()
            if datetime.fromisoformat(r["heartbeat"]).timestamp() < cutoff
        ]
        for run_id in stale:
            self.fail_run(run_id, "abandoned (stale heartbeat — process crashed)")
        return len(stale)

    # --- quarantine (poison batches) --------------------------------------
    def quarantine_and_advance(
        self, run_id: int, frame_from: int, frame_to: int, reason: str, attempts: int
    ) -> None:
        """The one deliberate skip: a batch that keeps failing is recorded in the
        failure table AND the cursor is advanced past it, so it can't block the
        pipeline forever. The range is preserved for later replay — never silent."""
        now = _now()
        with self._txn():
            self._conn.execute(
                """INSERT INTO failure (frame_from, frame_to, reason, attempts, created_at)
                   VALUES (?, ?, ?, ?, ?)""",
                (frame_from, frame_to, reason[:2000], attempts, now),
            )
            self._conn.execute(
                "UPDATE cursor SET frame_id = ?, updated_at = ? WHERE name = ?",
                (frame_to, now, CURSOR_NAME),
            )
            self._conn.execute(
                """UPDATE ingest_run
                   SET status='FAILED', error=?, finished_at=?, heartbeat=? WHERE id=?""",
                (f"quarantined: {reason[:1900]}", now, now, run_id),
            )

    def quarantined_ranges(self) -> list[dict]:
        return [
            dict(r)
            for r in self._conn.execute(
                "SELECT frame_from, frame_to, reason, attempts, created_at FROM failure ORDER BY id DESC LIMIT 50"
            ).fetchall()
        ]

    # --- observability ----------------------------------------------------
    def recent_runs(self, limit: int = 20) -> list[RunRow]:
        rows = self._conn.execute(
            "SELECT * FROM ingest_run ORDER BY id DESC LIMIT ?", (limit,)
        ).fetchall()
        return [
            RunRow(
                id=r["id"], cursor_from=r["cursor_from"], cursor_to=r["cursor_to"],
                rows_in=r["rows_in"], episodes_out=r["episodes_out"], status=r["status"],
                error=r["error"], started_at=r["started_at"], finished_at=r["finished_at"],
            )
            for r in rows
        ]

    def stats(self) -> dict:
        runs = self._conn.execute(
            "SELECT status, COUNT(*) c FROM ingest_run GROUP BY status"
        ).fetchall()
        return {
            "cursor": self.get_cursor(),
            "runs": {r["status"]: r["c"] for r in runs},
            "quarantined": self._conn.execute(
                "SELECT COUNT(*) c FROM failure"
            ).fetchone()["c"],
        }

    @contextmanager
    def _txn(self) -> Iterator[None]:
        try:
            self._conn.execute("BEGIN")
            yield
            self._conn.commit()
        except Exception:
            self._conn.rollback()
            raise
