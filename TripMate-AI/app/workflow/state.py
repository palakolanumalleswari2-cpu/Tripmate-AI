"""Shared LangGraph workflow state definition."""

from __future__ import annotations

from typing import Any, TypedDict


class TravelWorkflowState(TypedDict, total=False):
    """State dictionary passed across all four TripMate AI agent nodes."""

    thread_id: str
    session_id: str
    request: dict[str, Any]
    structured_requirements: dict[str, Any]

    # Individual agent outputs
    flight_output: dict[str, Any]
    hotel_output: dict[str, Any]
    itinerary_output: list[dict[str, Any]]
    budget_output: dict[str, Any]
    final_response: dict[str, Any]

    # Observability & reliability
    agent_trace: list[dict[str, Any]]
    warnings: list[str]
    errors: list[str]
