"""Tavily Search API client for hotel, historical landmark, and nature research."""

from __future__ import annotations

import logging
from typing import Any
import httpx

from app.config import get_settings

logger = logging.getLogger(__name__)

TAVILY_SEARCH_URL = "https://api.tavily.com/search"


async def search_hotels_and_destination(
    destination: str,
    budget: float,
    duration_days: int,
    preferences: str,
    max_results: int = 5,
) -> dict[str, Any]:
    """Search Tavily for real hotel listings, images, and destination guides."""
    settings = get_settings()
    if not settings.has_tavily():
        return {
            "status": "unavailable",
            "results": [],
            "images": [],
            "message": (
                "Tavily API key is not configured. Add TAVILY_API_KEY to your .env file "
                "for live hotel and destination web research."
            ),
        }

    nights = max(1, duration_days - 1)
    budget_per_night = max(45.0, (budget * 0.34) / nights)
    hotel_query = (
        f"best real hotels in {destination} near tourist attractions around ${int(budget_per_night)} "
        f"per night {preferences}"
    )

    body = {
        "api_key": settings.tavily_api_key,
        "query": hotel_query,
        "search_depth": "advanced",
        "include_images": True,
        "max_results": max_results,
        "include_answer": True,
    }

    try:
        async with httpx.AsyncClient(timeout=14.0) as client:
            response = await client.post(TAVILY_SEARCH_URL, json=body)
        if response.status_code == 429:
            logger.warning("Tavily rate limit reached.")
            return {
                "status": "unavailable",
                "results": [],
                "images": [],
                "message": "Tavily rate limit exceeded. Please try again shortly.",
            }
        response.raise_for_status()
        payload = response.json()
    except httpx.HTTPError as exc:
        logger.error("Tavily request failed: %s", exc)
        return {
            "status": "unavailable",
            "results": [],
            "images": [],
            "message": "Unable to reach Tavily Search right now.",
        }

    raw_results = payload.get("results", [])[:max_results]
    formatted: list[dict[str, Any]] = [
        {
            "title": item.get("title") or "Accommodation listing",
            "url": item.get("url") or "",
            "content": (item.get("content") or "")[:360],
            "score": item.get("score"),
        }
        for item in raw_results
    ]
    images = [str(u) for u in payload.get("images", []) if u]

    return {
        "status": "verified_live" if formatted else "unavailable",
        "results": formatted,
        "images": images,
        "answer": payload.get("answer") or "",
        "message": (
            f"Retrieved {len(formatted)} web research result(s) from Tavily."
            if formatted
            else "No live hotel results were returned by Tavily."
        ),
    }


async def search_destination_places(destination: str, kind: str = "historical") -> list[dict[str, Any]]:
    """Query Tavily for historical landmarks or natural attractions with source URLs."""
    settings = get_settings()
    if not settings.has_tavily():
        return []
    query = (
        f"top famous historical monuments temples forts museums in {destination}"
        if kind == "historical"
        else f"most beautiful natural places lakes waterfalls beaches viewpoints in {destination}"
    )
    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            response = await client.post(
                TAVILY_SEARCH_URL,
                json={
                    "api_key": settings.tavily_api_key,
                    "query": query,
                    "search_depth": "basic",
                    "include_images": True,
                    "max_results": 4,
                },
            )
        response.raise_for_status()
        payload = response.json()
        return payload.get("results", [])[:4]
    except httpx.HTTPError as exc:
        logger.warning("Place search failed for %s: %s", destination, exc)
        return []
