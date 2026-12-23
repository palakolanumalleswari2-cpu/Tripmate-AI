"""Agent 4: Final Response Agent assembling the complete structured travel plan."""

from __future__ import annotations

import time
from datetime import datetime, timezone
from typing import Any

from app.workflow.state import TravelWorkflowState


async def run_response_agent(state: TravelWorkflowState) -> dict[str, Any]:
    """Combine flight, hotel, itinerary, and budget outputs into final recommendations."""
    start = time.perf_counter()
    req = state.get("request", {})
    flight_output = state.get("flight_output", {"status": "unavailable", "summary": "Unavailable", "flights": [], "notes": []})
    hotel_output = state.get("hotel_output", {"status": "unavailable", "summary": "Unavailable", "hotels": [], "notes": []})
    itinerary_output = state.get("itinerary_output", [])
    budget_output = state.get("budget_output", {})
    trace = list(state.get("agent_trace", []))
    warnings = list(state.get("warnings", []))

    destination = str(req.get("destination", "your destination"))
    origin = str(req.get("origin", "your city"))
    duration_days = int(req.get("duration_days", len(itinerary_output) or 1))
    travellers = int(req.get("travellers", 1))
    budget = float(req.get("budget", 0))
    currency = str(req.get("currency", "USD"))

    final_recommendations = {
        "travel_tips": [
            f"Book airport transfers in {destination} ahead of arrival during peak travel seasons.",
            "Keep digital and offline copies of passports, visas, and reservation confirmations.",
            "Group attractions by neighborhood each day to reduce transit time and cost.",
        ],
        "important_considerations": [
            f"Verify local entry rules, visa requirements, and travel insurance before departing {origin}.",
            "Reconfirm museum and landmark opening hours directly on official websites.",
        ],
        "destination_recommendations": [
            f"Tailor meals and walks around your stated interests: {req.get('preferences') or 'local culture and dining'}.",
            "Reserve popular restaurants or guided experiences 1–2 weeks prior to arrival.",
        ],
        "budget_suggestions": [
            f"Target around {currency} {round((budget * 0.34) / max(1, duration_days), 2)} per night for accommodation (estimated).",
            "Maintain a 10% buffer for local transit, tips, and spontaneous activities.",
        ],
    }

    if req.get("special_requirements"):
        final_recommendations["important_considerations"].append(
            f"Special requirement noted: {req['special_requirements']}"
        )

    elapsed = int((time.perf_counter() - start) * 1000)
    trace.append(
        {
            "agent_name": "Final Response Agent",
            "status": "completed",
            "duration_ms": elapsed,
            "detail": "Compiled flight, hotel, itinerary, budget, and advisory outputs.",
        }
    )

    final_response = {
        "thread_id": state.get("thread_id", ""),
        "session_id": state.get("session_id", ""),
        "created_at": datetime.now(timezone.utc).isoformat(),
        "overview": {
            "origin": origin,
            "destination": destination,
            "departure_date": str(req.get("departure_date", "")),
            "return_date": str(req.get("return_date", "")),
            "travellers": travellers,
            "duration_days": duration_days,
            "estimated_total_budget": budget_output.get("total_estimated", budget),
            "budget_limit": budget,
            "currency": currency,
            "preferences": req.get("preferences", ""),
            "special_requirements": req.get("special_requirements", ""),
            "summary": (
                f"{duration_days}-day multi-agent travel plan from {origin} to {destination} "
                f"for {travellers} traveller(s)."
            ),
        },
        "flights": flight_output,
        "hotels": hotel_output,
        "itinerary": itinerary_output,
        "budget_breakdown": budget_output,
        "final_recommendations": final_recommendations,
        "agent_trace": trace,
        "warnings": warnings,
        "verification_notice": (
            "Live flight schedules and hotel listings are only marked verified when returned "
            "by AviationStack or Tavily. All budget figures and itinerary timings are AI estimates."
        ),
    }

    return {"final_response": final_response, "agent_trace": trace}
