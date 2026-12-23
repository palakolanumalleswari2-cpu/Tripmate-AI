"""Workflow orchestration tests for LangGraph StateGraph."""

import asyncio
from app.workflow.graph import execute_travel_workflow


def test_full_workflow_execution():
    result = asyncio.run(
        execute_travel_workflow(
            {
                "origin": "New York",
                "destination": "Kyoto",
                "departure_date": "2026-10-01",
                "return_date": "2026-10-03",
                "travellers": 2,
                "duration_days": 3,
                "budget": 3000,
                "currency": "USD",
                "preferences": "temples, food",
                "special_requirements": "",
                "natural_language_request": "",
            }
        )
    )
    assert result["thread_id"].startswith("trip_")
    assert result["overview"]["destination"] == "Kyoto"
    assert len(result["agent_trace"]) == 4
    assert "budget_breakdown" in result
