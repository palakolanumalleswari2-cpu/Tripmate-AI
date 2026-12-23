"""AviationStack API client for retrieving live flight schedules and status."""

from __future__ import annotations

import logging
from typing import Any
import httpx

from app.config import get_settings

logger = logging.getLogger(__name__)


class FlightServiceError(Exception):
    """Raised when flight lookup encounters a recoverable external API failure."""


# Common city-to-IATA lookup to help users who enter city names instead of codes
CITY_TO_IATA: dict[str, str] = {
    "new york": "JFK",
    "london": "LHR",
    "paris": "CDG",
    "tokyo": "HND",
    "kyoto": "KIX",
    "osaka": "KIX",
    "rome": "FCO",
    "naples": "NAP",
    "amalfi": "NAP",
    "zurich": "ZRH",
    "zermatt": "ZRH",
    "athens": "ATH",
    "santorini": "JTR",
    "bali": "DPS",
    "ubud": "DPS",
    "denpasar": "DPS",
    "delhi": "DEL",
    "new delhi": "DEL",
    "mumbai": "BOM",
    "bengaluru": "BLR",
    "bangalore": "BLR",
    "hyderabad": "HYD",
    "chennai": "MAA",
    "dubai": "DXB",
    "singapore": "SIN",
    "bangkok": "BKK",
    "los angeles": "LAX",
    "san francisco": "SFO",
    "chicago": "ORD",
    "sydney": "SYD",
}


def resolve_iata(location: str) -> str | None:
    """Resolve an explicit 3-letter IATA code or known city name."""
    cleaned = location.strip()
    if len(cleaned) == 3 and cleaned.isalpha():
        return cleaned.upper()
    lowered = cleaned.lower().split(",")[0].strip()
    return CITY_TO_IATA.get(lowered)


async def search_flights(origin: str, destination: str, limit: int = 5) -> dict[str, Any]:
    """Query AviationStack for flights without fabricating live availability."""
    settings = get_settings()
    if not settings.has_aviationstack():
        return {
            "status": "unavailable",
            "flights": [],
            "message": (
                "AviationStack API key is not configured. Add AVIATIONSTACK_API_KEY "
                "to your .env file to retrieve live flight schedules."
            ),
        }

    dep_iata = resolve_iata(origin)
    arr_iata = resolve_iata(destination)
    params: dict[str, Any] = {
        "access_key": settings.aviationstack_api_key,
        "limit": limit,
    }
    if dep_iata:
        params["dep_iata"] = dep_iata
    if arr_iata:
        params["arr_iata"] = arr_iata

    url = f"{settings.aviationstack_base_url.rstrip('/')}/flights"
    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            response = await client.get(url, params=params)
        if response.status_code == 429:
            logger.warning("AviationStack rate limit reached.")
            return {
                "status": "unavailable",
                "flights": [],
                "message": "AviationStack rate limit exceeded. Try again later.",
            }
        response.raise_for_status()
        payload = response.json()
    except httpx.HTTPError as exc:
        logger.error("AviationStack request failed: %s", exc)
        return {
            "status": "unavailable",
            "flights": [],
            "message": "Unable to reach AviationStack right now. Flight data is temporarily unavailable.",
        }

    if "error" in payload:
        api_err = payload["error"].get("message", "Unknown API error")
        logger.error("AviationStack API error: %s", api_err)
        return {
            "status": "unavailable",
            "flights": [],
            "message": f"AviationStack returned an error: {api_err}",
        }

    flights: list[dict[str, Any]] = []
    for item in payload.get("data", [])[:limit]:
        airline = item.get("airline") or {}
        flight = item.get("flight") or {}
        dep = item.get("departure") or {}
        arr = item.get("arrival") or {}
        flights.append(
            {
                "airline": airline.get("name") or "Unknown airline",
                "flight_number": flight.get("iata") or flight.get("number") or "N/A",
                "departure_airport": dep.get("airport") or dep.get("iata") or origin,
                "arrival_airport": arr.get("airport") or arr.get("iata") or destination,
                "departure_time": dep.get("scheduled") or "Not published",
                "arrival_time": arr.get("scheduled") or "Not published",
                "status": item.get("flight_status") or "scheduled",
                "source_url": "https://aviationstack.com/",
                "data_source": "verified_live",
            }
        )

    return {
        "status": "verified_live" if flights else "unavailable",
        "flights": flights,
        "message": (
            f"Retrieved {len(flights)} live schedule record(s) from AviationStack."
            if flights
            else "No live matching flights were returned for this route right now."
        ),
    }
