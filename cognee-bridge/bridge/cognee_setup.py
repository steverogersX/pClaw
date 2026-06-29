"""One-time cognee configuration, shared by ingest and recall.

Pins cognee's system/data directories to a short path so Lance's deeply-nested
filenames don't exceed the Windows 260-char MAX_PATH limit.
"""
from __future__ import annotations

import os

from .config import settings

_configured = False


def configure() -> None:
    global _configured
    if _configured:
        return
    import cognee

    os.makedirs(settings.cognee_system_root, exist_ok=True)
    os.makedirs(settings.cognee_data_root, exist_ok=True)
    cognee.config.system_root_directory(settings.cognee_system_root)
    cognee.config.data_root_directory(settings.cognee_data_root)
    _configured = True
