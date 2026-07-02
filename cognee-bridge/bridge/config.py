"""Bridge configuration, loaded once from the environment (.env)."""
from __future__ import annotations

import os
from dataclasses import dataclass, field

try:
    from dotenv import load_dotenv

    load_dotenv()
except ImportError:  # dotenv is optional; env vars still work without it
    pass


def _csv(name: str) -> list[str]:
    raw = os.getenv(name, "")
    return [part.strip() for part in raw.split(",") if part.strip()]


@dataclass(frozen=True)
class Settings:
    # Read-only path to screenpipe's SQLite (we never write to it)
    screenpipe_db: str = os.getenv("SCREENPIPE_DB_PATH") or os.path.join(
        os.path.expanduser("~"), ".screenpipe", "db.sqlite"
    )

    state_db: str = os.getenv("BRIDGE_STATE_DB", "./bridge_state.db")
    batch_size: int = int(os.getenv("BRIDGE_BATCH_SIZE", "500"))
    window_gap_min: int = int(os.getenv("BRIDGE_WINDOW_GAP_MIN", "5"))
    min_text_len: int = int(os.getenv("BRIDGE_MIN_TEXT_LEN", "24"))
    ignored_apps: list[str] = field(default_factory=lambda: _csv("BRIDGE_IGNORED_APPS"))
    poll_seconds: int = int(os.getenv("BRIDGE_POLL_SECONDS", "900"))
    max_retries: int = int(os.getenv("BRIDGE_MAX_RETRIES", "3"))
    dataset: str = os.getenv("COGNEE_DATASET", "screen")
    # When the server starts, also run the ingestion loop in the background
    autoingest: bool = os.getenv("BRIDGE_AUTOINGEST", "true").lower() in ("1", "true", "yes")

    # cognee's LLM for graph building (cognify). Mirrored here so the bridge can
    # switch providers at runtime when the primary is rate-limited.
    llm_provider: str = os.getenv("LLM_PROVIDER", "gemini")
    llm_model: str = os.getenv("LLM_MODEL", "gemini/gemini-2.5-flash")
    llm_api_key: str = os.getenv("LLM_API_KEY", "")
    # Fallback LLM used for cognify when the primary returns a rate-limit (429).
    # Empty api key → no fallback (we just pause and retry the primary next tick).
    fallback_llm_provider: str = os.getenv("FALLBACK_LLM_PROVIDER", "mistral")
    fallback_llm_model: str = os.getenv("FALLBACK_LLM_MODEL", "mistral/mistral-small-latest")
    fallback_llm_api_key: str = os.getenv("FALLBACK_LLM_API_KEY", "")
    # cognee's stores. MUST be a short path on Windows — Lance filenames are deep
    # and blow past the 260-char MAX_PATH if nested under site-packages.
    cognee_system_root: str = os.getenv("COGNEE_SYSTEM_ROOT") or os.path.join(
        os.path.expanduser("~"), ".pclaw", "cg", "sys"
    )
    cognee_data_root: str = os.getenv("COGNEE_DATA_ROOT") or os.path.join(
        os.path.expanduser("~"), ".pclaw", "cg", "data"
    )


settings = Settings()
