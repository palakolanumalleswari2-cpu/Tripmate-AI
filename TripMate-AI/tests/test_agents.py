"""Unit tests for the four specialized TripMate AI agents."""

import asyncio
from app.agents.flight_agent import run_flight_agent
from app.agents.hotel_agent import run_hotel_agent
from app.agents.itinerary_agent import run_itinerary_agent
from app.agents.response_agent import run_response_agent


def test_flight_agent_handles_missing_credentials():
    state = {
        "request": {"origin": "New York", "destination": "Tokyo"},
        "agent_trace": [],
        "warnings": [],
    }
    result = asyncio.run(run_flight_agent(state))
    assert "flight_output" in result
    assert result["flight_output"]["status"] in ("unavailable", "verified_live")
    assert len(result["agent_trace"]) == 1


def test_hotel_agent_handles_missing_credentials():
    state = {
        "request": {
            "destination": "Kyoto",
            "budget": 2000,
            "duration_days": 4,
            "preferences": "culture",
        },
        "agent_trace": [],
        "warnings": [],
    }
    result = asyncio.run(run_hotel_agent(state))
    assert "hotel_output" in result
    assert len(result["agent_trace"]) == 1


def test_itinerary_and_response_agents():
    state = {
        "thread_id": "test_thread_01",
        "session_id": "test_session_01",
        "request": {
            "origin": "London",
            "destination": "Santorini",
            "departure_date": "2026-09-10",
            "return_date": "2026-09-12",
            "travellers": 2,
            "duration_days": 3,
            "budget": 2400,
            "currency": "USD",
            "preferences": "coastline and dining",
        },
        "agent_trace": [],
        "warnings": [],
    }
    itinerary_result = asyncio.run(run_itinerary_agent(state))
    assert itinerary_result["budget_output"]["total_estimated"] > 0
    state.update(itinerary_result)
    final_result = asyncio.run(run_response_agent(state))
    assert final_result["final_response"]["thread_id"] == "test_thread_01"
    assert "final_recommendations" in final_result["final_response"]
