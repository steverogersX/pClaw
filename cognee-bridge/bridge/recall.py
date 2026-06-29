"""Retrieval-only query over cognee.

We deliberately default to CHUNKS / INSIGHTS (no LLM completion) so cognee returns
*memory*, and pClaw's own agent (Gemini) writes the final answer. That keeps a
single LLM in the system and full control over the prompt.

On any failure this raises ApiError — the server's global handler formats it.
"""
from __future__ import annotations

from .config import settings
from .schemas import ApiError


# retrieval-only modes → cognee SearchType member names (no LLM completion).
# Member names vary across cognee versions, so resolve with getattr + fallback.
_MODE_TO_MEMBER = {
    "chunks": "CHUNKS",
    "lexical": "CHUNKS_LEXICAL",
    "summaries": "SUMMARIES",
}


def _search_type(mode: str):
    try:
        from cognee import SearchType  # type: ignore
    except ImportError:
        from cognee.modules.search.types import SearchType  # type: ignore

    member = _MODE_TO_MEMBER.get(mode.lower(), "CHUNKS")
    return getattr(SearchType, member, None) or SearchType.CHUNKS


def _normalize(results, top_k: int) -> list:
    """cognee groups results by dataset: [{dataset_name, search_result: [chunk...]}].
    Flatten to a list of {text, source, id} — source is the node_set (e.g.
    "screenpipe:frames:1-5") so the agent can cite back to screenpipe."""
    if results is None:
        return []
    if not isinstance(results, list):
        results = [results]

    chunks = []
    for r in results:
        if isinstance(r, dict) and isinstance(r.get("search_result"), list):
            chunks.extend(r["search_result"])
        else:
            chunks.append(r)

    out = []
    for c in chunks[:top_k]:
        if isinstance(c, dict):
            out.append(
                {
                    "text": c.get("text") or c.get("content") or "",
                    "source": c.get("belongs_to_set") or c.get("source_node_set"),
                    "id": c.get("id"),
                }
            )
        else:
            out.append({"text": str(c)})
    return out


async def _do_search(cognee, query: str, search_type):
    # cognee.search signature varies by version.
    try:
        return await cognee.search(
            query_text=query, query_type=search_type, datasets=[settings.dataset]
        )
    except TypeError:
        pass
    try:
        return await cognee.search(query_text=query, query_type=search_type)
    except TypeError:
        return await cognee.search(search_type, query)


async def recall(query: str, top_k: int = 10, mode: str = "chunks") -> list:
    """Return relevant memory for `query` — no answer synthesis (retrieval only)."""
    try:
        import cognee

        from .cognee_setup import configure

        configure()
        search_type = _search_type(mode)
        results = await _do_search(cognee, query, search_type)
    except ApiError:
        raise
    except ImportError as exc:
        raise ApiError.upstream(f"cognee unavailable: {exc}")
    except Exception as exc:  # noqa: BLE001 — surface any backend failure as upstream
        raise ApiError.upstream(f"recall failed: {exc}")
    return _normalize(results, top_k)
