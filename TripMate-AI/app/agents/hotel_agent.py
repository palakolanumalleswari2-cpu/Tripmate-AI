"""Agent 2: Hotel Research Agent backed by Tavily Search API."""

from __future__ import annotations

import logging
import time
from typing import Any

from app.services.hotel_service import search_hotels_and_destination
from app.workflow.state import TravelWorkflowState

logger = logging.getLogger(__name__)


async def run_hotel_agent(state: TravelWorkflowState) -> dict[str, Any]:
    """Research accommodations using Tavily while avoiding invented availability."""
    start = time.perf_counter()
    req = state.get("request", {})
    destination = str(req.get("destination", ""))
    budget = float(req.get("budget", 1500))
    duration_days = int(req.get("duration_days", 4))
    preferences = str(req.get("preferences", ""))

    trace = list(state.get("agent_trace", []))
    warnings = list(state.get("warnings", []))

    try:
        result = await search_hotels_and_destination(
            destination=destination,
            budget=budget,
            duration_days=duration_days,
            preferences=preferences,
        )
        raw_results = result.get("results", [])
        status = result.get("status", "unavailable")
        nightly_target = max(40.0, (budget * 0.35) / max(1, duration_days))

        hotels: list[dict[str, Any]] = []
        for idx, item in enumerate(raw_results):
            hotels.append(
                {
                    "name": item.get("title", f"Stay option {idx + 1}"),
                    "location": destination,
                    "tier": "Budget-aligned" if nightly_target < 120 else "Mid-range / Boutique",
                    "highlights": item.get("content", "Web research summary from Tavily."),
                    "estimated_nightly_range": f"Target ~${int(nightly_target * 0.8)}–${int(nightly_target * 1.15)} / night (estimated)",
                    "source_url": item.get("url"),
                    "data_source": "verified_live",
                }
            )

        if not hotels:
            warnings.append(result.get("message", "Live hotel listings unavailable."))

        output = {
            "status": "verified_live" if hotels else "unavailable",
            "summary": result.get("message", ""),
            "hotels": hotels,
            "notes": [
                "Hotel links come from Tavily web search when TAVILY_API_KEY is configured.",
                "Nightly price bands are budget-planning targets, not verified live room rates.",
            ],
        }
        elapsed = int((time.perf_counter() - start) * 1000)
        trace.append(
            {
                "agent_name": "Hotel Research Agent",
                "status": "completed" if hotels else "partial",
                "duration_ms": elapsed,
                "detail": output["summary"],
            }
        )
        return {"hotel_output": output, "agent_trace": trace, "warnings": warnings}
    except Exception as exc:
        logger.exception("Hotel Research Agent failed: %s", exc)
        elapsed = int((time.perf_counter() - start) * 1000)
        warnings.append("Hotel Research Agent encountered an error; continuing workflow.")
        trace.append(
            {
                "agent_name": "Hotel Research Agent",
                "status": "failed",
                "duration_ms": elapsed,
                "detail": str(exc),
            }
        )
        return {
            "hotel_output": {
                "status": "unavailable",
                "summary": "Live hotel research failed temporarily.",
                "hotels": [],
                "notes": ["Search trusted booking platforms to confirm real-time rates."],
            },
            "agent_trace": trace,
            "warnings": warnings,
        }
