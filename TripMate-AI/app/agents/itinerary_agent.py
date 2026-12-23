"""Agent 3: Itinerary Generation Agent using Groq LLM and LangChain prompts."""

from __future__ import annotations

import json
import logging
import time
from datetime import date, timedelta
from typing import Any

from langchain_core.prompts import ChatPromptTemplate
from langchain_groq import ChatGroq

from app.config import get_settings
from app.workflow.state import TravelWorkflowState

logger = logging.getLogger(__name__)

ITINERARY_PROMPT = ChatPromptTemplate.from_messages(
    [
        (
            "system",
            "You are an experienced travel guide for TripMate AI. "
            "Produce strictly valid JSON containing a realistic day-by-day schedule. "
            "Never invent live ticket prices, flight numbers, or hotel availability. "
            "Label all costs clearly as estimates.",
        ),
        (
            "human",
            "Create a {duration_days}-day itinerary for {travellers} traveller(s) visiting "
            "{destination} from {origin}.\n"
            "Dates: {departure_date} to {return_date}\n"
            "Total budget: {currency} {budget}\n"
            "Preferences: {preferences}\n"
            "Special requirements: {special_requirements}\n"
            "Additional request: {natural_language_request}\n\n"
            "Return ONLY a JSON array of objects, one per day, with keys:\n"
            "day_number (int), date_label (str), theme (str), "
            "morning (list[str]), afternoon (list[str]), evening (list[str]), "
            "attractions (list[str]), recommended_restaurants (list[str]), estimated_day_cost (float).",
        ),
    ]
)


def _extract_json_array(text: str) -> list[dict[str, Any]]:
    cleaned = text.strip()
    if cleaned.startswith("```"):
        cleaned = cleaned.split("```", 2)[1]
        if cleaned.startswith("json"):
            cleaned = cleaned[4:]
        cleaned = cleaned.strip()
    start = cleaned.find("[")
    end = cleaned.rfind("]")
    if start != -1 and end != -1 and end > start:
        cleaned = cleaned[start : end + 1]
    parsed = json.loads(cleaned)
    if not isinstance(parsed, list):
        raise ValueError("LLM output was not a JSON array.")
    return parsed


def _build_estimated_budget(budget: float, duration_days: int, currency: str) -> dict[str, Any]:
    flights = round(budget * 0.28, 2)
    accommodation = round(budget * 0.32, 2)
    food = round(budget * 0.17, 2)
    local_transportation = round(budget * 0.08, 2)
    attraction_tickets = round(budget * 0.09, 2)
    other = round(budget * 0.06, 2)
    total = round(flights + accommodation + food + local_transportation + attraction_tickets + other, 2)
    remaining = round(budget - total, 2)
    return {
        "flights": flights,
        "transportation": round(flights + local_transportation, 2),
        "local_transportation": local_transportation,
        "accommodation": accommodation,
        "food": food,
        "activities": attraction_tickets,
        "attraction_tickets": attraction_tickets,
        "other": other,
        "total_estimated": total,
        "remaining_budget": remaining,
        "budget_limit": budget,
        "currency": currency,
        "within_budget": total <= budget,
        "note": (
            f"Estimated allocation across {duration_days} day(s). "
            "Actual fares and hotel rates vary by season and booking window."
        ),
    }


def _date_for_day(dep_str: str, offset: int) -> str:
    try:
        d = date.fromisoformat(dep_str) + timedelta(days=offset)
        return d.strftime("%b %d, %Y")
    except ValueError:
        return f"Day {offset + 1}"


async def run_itinerary_agent(state: TravelWorkflowState) -> dict[str, Any]:
    """Generate structured day-wise morning/afternoon/evening itinerary via Groq LLM."""
    start = time.perf_counter()
    req = state.get("request", {})
    settings = get_settings()
    trace = list(state.get("agent_trace", []))
    warnings = list(state.get("warnings", []))

    duration_days = int(req.get("duration_days", 3))
    budget = float(req.get("budget", 1500))
    currency = str(req.get("currency", "USD"))
    destination = str(req.get("destination", "Destination"))
    dep_date = str(req.get("departure_date", ""))

    budget_breakdown = _build_estimated_budget(budget, duration_days, currency)

    if not settings.has_groq():
        warnings.append(
            "GROQ_API_KEY is not configured; returning a structured planning template "
            "instead of a live LLM-generated itinerary."
        )
        per_day_cost = round((budget * 0.30) / max(1, duration_days), 2)
        template_days = [
            {
                "day_number": idx + 1,
                "date_label": _date_for_day(dep_date, idx),
                "theme": f"Explore {destination} — Day {idx + 1}",
                "morning": [f"Morning orientation walk and breakfast in central {destination}."],
                "afternoon": [f"Visit a signature cultural landmark matching: {req.get('preferences', 'local highlights')}."],
                "evening": [f"Local dinner and relaxed evening stroll in {destination}."],
                "attractions": [f"Historic center of {destination}", "Local culinary market"],
                "recommended_restaurants": [],
                "estimated_day_cost": per_day_cost,
            }
            for idx in range(duration_days)
        ]
        elapsed = int((time.perf_counter() - start) * 1000)
        trace.append(
            {
                "agent_name": "Itinerary Generation Agent",
                "status": "partial",
                "duration_ms": elapsed,
                "detail": "Template itinerary created (GROQ_API_KEY not configured).",
            }
        )
        return {
            "itinerary_output": template_days,
            "budget_output": budget_breakdown,
            "agent_trace": trace,
            "warnings": warnings,
        }

    try:
        llm = ChatGroq(
            api_key=settings.groq_api_key,
            model=settings.groq_model,
            temperature=0.35,
        )
        chain = ITINERARY_PROMPT | llm
        ai_message = await chain.ainvoke(
            {
                "duration_days": duration_days,
                "travellers": req.get("travellers", 2),
                "destination": destination,
                "origin": req.get("origin", ""),
                "departure_date": dep_date,
                "return_date": str(req.get("return_date", "")),
                "currency": currency,
                "budget": budget,
                "preferences": req.get("preferences", ""),
                "special_requirements": req.get("special_requirements", "None"),
                "natural_language_request": req.get("natural_language_request", "None"),
            }
        )
        days = _extract_json_array(str(ai_message.content))
        elapsed = int((time.perf_counter() - start) * 1000)
        trace.append(
            {
                "agent_name": "Itinerary Generation Agent",
                "status": "completed",
                "duration_ms": elapsed,
                "detail": f"Generated {len(days)}-day itinerary with Groq ({settings.groq_model}).",
            }
        )
        return {
            "itinerary_output": days,
            "budget_output": budget_breakdown,
            "agent_trace": trace,
            "warnings": warnings,
        }
    except Exception as exc:
        logger.exception("Itinerary Generation Agent failed: %s", exc)
        warnings.append(f"Groq LLM itinerary generation error: {exc}")
        elapsed = int((time.perf_counter() - start) * 1000)
        trace.append(
            {
                "agent_name": "Itinerary Generation Agent",
                "status": "failed",
                "duration_ms": elapsed,
                "detail": str(exc),
            }
        )
        return {
            "itinerary_output": [],
            "budget_output": budget_breakdown,
            "agent_trace": trace,
            "warnings": warnings,
        }
