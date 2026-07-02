"""One-time cognee configuration, shared by ingest and recall.

Pins cognee's system/data directories to a short path so Lance's deeply-nested
filenames don't exceed the Windows 260-char MAX_PATH limit, and selects the LLM
used for graph building (cognify).

The LLM can be switched at runtime between the primary (Gemini) and a fallback
(Mistral): cognee builds its LLM client from the *current* config on every call,
so `set_llm_config` before a cognify takes effect immediately. See `use_fallback`.
"""
from __future__ import annotations

import logging
import os

from .config import settings

log = logging.getLogger("bridge.cognee_setup")

_configured = False
_active = "primary"


def _patch_llm_retry() -> None:
    """Make cognee's LLM retry fail fast.

    cognee's default retry floors at `stop_after_attempt(2) & stop_after_delay(240)`
    — the `&` means it keeps retrying until BOTH hold, i.e. a minimum of 240s of
    backoff before the error propagates. On a rate-limited primary that's ~4min of
    hammering the exhausted quota before our fallback ever sees the 429. Replace it
    with an attempt-only stop so a 429 surfaces in seconds and we switch providers.

    Must run before any adapter imports the symbol (adapters do
    `from retry_config import llm_retry_stop_condition`), so we call this from
    `configure()`, before the first `get_llm_client`."""
    from tenacity import stop_after_attempt
    from cognee.infrastructure.llm import retry_config

    retry_config.llm_retry_stop_condition = stop_after_attempt(2)


def _apply_llm(provider: str, model: str, api_key: str) -> None:
    import cognee

    cognee.config.set_llm_config(
        {"llm_provider": provider, "llm_model": model, "llm_api_key": api_key}
    )


def configure() -> None:
    global _configured
    if _configured:
        return
    import cognee

    os.makedirs(settings.cognee_system_root, exist_ok=True)
    os.makedirs(settings.cognee_data_root, exist_ok=True)
    cognee.config.system_root_directory(settings.cognee_system_root)
    cognee.config.data_root_directory(settings.cognee_data_root)
    _patch_llm_retry()
    use_primary()
    _configured = True


def has_fallback() -> bool:
    """A fallback LLM is available only when its api key is configured."""
    return bool(settings.fallback_llm_api_key)


def active() -> str:
    """Which LLM cognify is currently using: 'primary' or 'fallback'."""
    return _active


def use_primary() -> None:
    global _active
    _apply_llm(settings.llm_provider, settings.llm_model, settings.llm_api_key)
    _active = "primary"


def use_fallback() -> None:
    global _active
    _apply_llm(
        settings.fallback_llm_provider,
        settings.fallback_llm_model,
        settings.fallback_llm_api_key,
    )
    _active = "fallback"
