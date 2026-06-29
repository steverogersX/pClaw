"""CLI entrypoint.

  python -m bridge run      # process new frames once, then exit
  python -m bridge loop     # process on a schedule (BRIDGE_POLL_SECONDS)
  python -m bridge serve    # run the HTTP API (recall / run / status)
  python -m bridge status   # print cursor / run / quarantine stats
"""
from __future__ import annotations

import argparse
import asyncio
import json
import logging

from .config import settings
from .ingest import drain
from .state import State

log = logging.getLogger("bridge")


async def _loop() -> None:
    state = State(settings.state_db)
    log.info("loop started — polling every %ss", settings.poll_seconds)
    while True:
        results = await drain(state)
        committed = sum(r.get("rows", 0) for r in results if r["status"] == "completed")
        log.info("tick: %s runs, %s frames committed", len(results), committed)
        await asyncio.sleep(settings.poll_seconds)


def main() -> None:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(name)s: %(message)s",
    )
    parser = argparse.ArgumentParser(prog="bridge")
    sub = parser.add_subparsers(dest="cmd", required=True)
    sub.add_parser("run", help="process new frames once")
    sub.add_parser("loop", help="process on a schedule")
    sub.add_parser("status", help="print stats")
    serve = sub.add_parser("serve", help="run the HTTP API")
    serve.add_argument("--host", default="127.0.0.1")
    serve.add_argument("--port", type=int, default=8765)

    args = parser.parse_args()

    if args.cmd == "run":
        state = State(settings.state_db)
        print(json.dumps(asyncio.run(drain(state)), indent=2))
    elif args.cmd == "loop":
        asyncio.run(_loop())
    elif args.cmd == "status":
        state = State(settings.state_db)
        print(json.dumps(state.stats(), indent=2))
    elif args.cmd == "serve":
        import uvicorn

        uvicorn.run("bridge.server:app", host=args.host, port=args.port)


if __name__ == "__main__":
    main()
