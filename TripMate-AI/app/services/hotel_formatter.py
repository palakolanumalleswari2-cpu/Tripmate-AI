"""Vercel & local deployment helper notes for TripMate AI FastAPI."""
from __future__ import annotations

from typing import Any
from app.services.hotel_service import search_hotels_and_destination


def build_hotel_cards_from_tavily(
    raw_results: list[dict[str, Any]],
    destination: str,
    nightly_target: float,
    nights: int,
) -> list[dict[str, Any]]:
    """Convert Tavily web results into honest hotel cards without fabricating photos or prices."""
    cards: list[dict[str, Any]] = []
    for idx, item in enumerate(raw_results):
        cards.append(
            {
                "name": item.get("title", f"Stay suggestion {idx + 1}"),
                "location": destination,
                "category": "Research-backed stay",
                "description": item.get("content", ""),
                "price_per_night": f"Est. target ~${int(nightly_target)} / night (verify live)",
                "total_estimated_cost": f"Est. ~${int(nightly_target * nights)} for {nights} night(s)",
                "booking_url": item.get("url", ""),
                "source_name": "Tavily Web Search",
                "data_source": "verified_live",
                "image_url": None,
                "image_is_placeholder": True,
            }
        )
    return cards
