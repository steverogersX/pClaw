"""Local HTTP surface for the bridge.

Endpoints never build error responses or catch-and-format. They call services
that `raise ApiError(...)`. The global handlers below turn any error into the one
unified envelope:

    { "success": true,  "data": <T> }                     # ok
    { "success": false, "data": null,
      "error": { "message": "..." } }                      # failure
"""
from __future__ import annotations

import asyncio
import logging
from contextlib import asynccontextmanager
from typing import Any, Literal

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from starlette.exceptions import HTTPException as StarletteHTTPException

from .config import settings
from .ingest import drain, run_once
from .recall import recall
from .schemas import ApiError, ApiResponse
from .screenpipe import max_frame_id
from .state import State

log = logging.getLogger("bridge.server")
state = State(settings.state_db)


async def _ingest_loop() -> None:
    """Background ingester: drain new frames into cognee, sleep, repeat.

    When the cursor has caught up (no new frames), `drain` returns `idle` and we
    just sleep until the next tick — no error.
    """
    log.info("ingest loop started — every %ss", settings.poll_seconds)
    while True:
        try:
            results = await drain(state)
            committed = sum(r.get("rows", 0) for r in results if r["status"] == "completed")
            statuses = [r["status"] for r in results] or ["idle"]
            log.info("ingest tick: %s frames committed, statuses=%s", committed, statuses)
        except Exception as exc:  # never let the loop die
            log.exception("ingest loop error (continuing next tick): %s", exc)
        await asyncio.sleep(settings.poll_seconds)


@asynccontextmanager
async def lifespan(_: FastAPI):
    task = asyncio.create_task(_ingest_loop()) if settings.autoingest else None
    try:
        yield
    finally:
        if task:
            task.cancel()
            try:
                await task
            except asyncio.CancelledError:
                pass


app = FastAPI(title="pClaw cognee bridge", version="0.1.0", lifespan=lifespan)


# --- global error handling -----------------------------------------------
# Every error is funnelled into an ApiError, then rendered as the unified
# envelope. This is the only place a response is built on error.
def _fail(error: ApiError) -> JSONResponse:
    return JSONResponse(
        status_code=error.status_code,
        content=ApiResponse.err(error).model_dump(),
    )


@app.exception_handler(ApiError)
async def _api_error(_: Request, exc: ApiError) -> JSONResponse:
    return _fail(exc)


@app.exception_handler(RequestValidationError)
async def _validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
    first = exc.errors()[0] if exc.errors() else {}
    loc = ".".join(str(p) for p in first.get("loc", []) if p != "body")
    msg = f"{loc}: {first.get('msg', 'invalid request')}".strip(": ")
    return _fail(ApiError(msg or "invalid request", 422))


@app.exception_handler(StarletteHTTPException)
async def _http_error(_: Request, exc: StarletteHTTPException) -> JSONResponse:
    return _fail(ApiError(str(exc.detail), exc.status_code))


@app.exception_handler(Exception)
async def _unhandled_error(_: Request, exc: Exception) -> JSONResponse:
    return _fail(ApiError.internal(str(exc) or exc.__class__.__name__))


# --- payload (data: T) models --------------------------------------------
class HealthData(BaseModel):
    ok: bool


class RecallRequest(BaseModel):
    query: str = Field(min_length=1, max_length=2000)
    top_k: int = Field(default=10, ge=1, le=100)
    mode: Literal["chunks", "lexical", "summaries"] = "chunks"


class RunRequest(BaseModel):
    drain: bool = False  # process the whole backlog vs. a single batch
    max_runs: int = Field(default=100, ge=1, le=1000)


class RecallData(BaseModel):
    query: str
    mode: str
    results: list[Any]


# --- endpoints (controllers): no try/except, just raise via services ------
@app.get("/health", response_model=ApiResponse[HealthData])
def health() -> ApiResponse[HealthData]:
    return ApiResponse.ok(HealthData(ok=True))


@app.post("/recall", response_model=ApiResponse[RecallData])
async def recall_endpoint(req: RecallRequest) -> ApiResponse[RecallData]:
    results = await recall(req.query, top_k=req.top_k, mode=req.mode)
    return ApiResponse.ok(RecallData(query=req.query, mode=req.mode, results=results))


@app.post("/run", response_model=ApiResponse[dict])
async def run_endpoint(req: RunRequest | None = None) -> ApiResponse[dict]:
    req = req or RunRequest()
    if req.drain:
        return ApiResponse.ok({"runs": await drain(state, max_runs=req.max_runs)})
    return ApiResponse.ok(await run_once(state))


@app.get("/status", response_model=ApiResponse[dict])
def status() -> ApiResponse[dict]:
    cursor = state.get_cursor()
    return ApiResponse.ok(
        {
            **state.stats(),
            "lag": max(max_frame_id() - cursor, 0),
            "recent_runs": [r.__dict__ for r in state.recent_runs(10)],
            "quarantined_ranges": state.quarantined_ranges(),
        }
    )
