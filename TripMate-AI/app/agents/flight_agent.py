"""Agent 1: Flight Research Agent backed by AviationStack."""

from __future__ import annotations

import logging
import time
from typing import Any

from app.services.flight_service import search_flights
from app.workflow.state import TravelWorkflowState

logger = logging.getLogger(__name__)


async def run_flight_agent(state: TravelWorkflowState) -> dict[str, Any]:
    """Query AviationStack for live flights matching origin and destination."""
    start = time.perf_counter()
    req = state.get("request", {})
    origin = str(req.get("origin", ""))
    destination = str(req.get("destination", ""))
    trace = list(state.get("agent_trace", []))
    warnings = list(state.get("warnings", []))

    try:
        result = await search_flights(origin=origin, destination=destination, limit=5)
        status = result.get("status", "unavailable")
        flights = result.get("flights", [])
        message = result.get("message", "")

        if status != "verified_live":
            warnings.append(f"Flight data unavailable: {message}")

        output = {
            "status": status,
            "summary": message,
            "flights": flights,
            "notes": [
                "Schedules are fetched directly from AviationStack when AVIATIONSTACK_API_KEY is configured.",
                "TripMate AI never fabricates live flight numbers, prices, or seat availability.",
            ],
        }
        elapsed = int((time.perf_counter() - start) * 1000)
        trace.append(
            {
                "agent_name": "Flight Research Agent",
                "status": "completed" if status == "verified_live" else "partial",
                "duration_ms": elapsed,
                "detail": message,
            }
        )
        return {"flight_output": output, "agent_trace": trace, "warnings": warnings}
    except Exception as exc:
        logger.exception("Flight Research Agent failed: %s", exc)
        elapsed = int((time.perf_counter() - start) * 1000)
        warnings.append("Flight Research Agent encountered an error; continuing workflow.")
        trace.append(
            {
                "agent_name": "Flight Research Agent",
                "status": "failed",
                "duration_ms": elapsed,
                "detail": str(exc),
            }
        )
        return {
            "flight_output": {
                "status": "unavailable",
                "summary": "Live flight lookup failed temporarily.",
                "flights": [],
                "notes": ["Check airline websites directly for live fares."],
            },
            "agent_trace": trace,
            "warnings": warnings,
        }
