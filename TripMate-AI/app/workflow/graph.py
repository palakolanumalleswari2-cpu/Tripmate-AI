"""LangGraph multi-agent workflow orchestration for TripMate AI."""

from __future__ import annotations

import logging
import uuid
from typing import Any

from langgraph.graph import END, StateGraph

from app.agents.flight_agent import run_flight_agent
from app.agents.hotel_agent import run_hotel_agent
from app.agents.itinerary_agent import run_itinerary_agent
from app.agents.response_agent import run_response_agent
from app.database.checkpoint import checkpointer_manager
from app.workflow.state import TravelWorkflowState

logger = logging.getLogger(__name__)


def _route_after_research(state: TravelWorkflowState) -> str:
    """Conditional routing hook verifying request has valid duration before itinerary."""
    req = state.get("request", {})
    if int(req.get("duration_days", 0)) < 1:
        return "final_response_agent"
    return "itinerary_agent"


def build_travel_workflow(use_checkpointer: bool = True):
    """Compile the 4-agent LangGraph StateGraph with optional PostgreSQL checkpointing."""
    graph = StateGraph(TravelWorkflowState)

    # Register specialized agent nodes
    graph.add_node("flight_research_agent", run_flight_agent)
    graph.add_node("hotel_research_agent", run_hotel_agent)
    graph.add_node("itinerary_agent", run_itinerary_agent)
    graph.add_node("final_response_agent", run_response_agent)

    # Define execution edges and conditional routing
    graph.set_entry_point("flight_research_agent")
    graph.add_edge("flight_research_agent", "hotel_research_agent")
    graph.add_conditional_edges(
        "hotel_research_agent",
        _route_after_research,
        {
            "itinerary_agent": "itinerary_agent",
            "final_response_agent": "final_response_agent",
        },
    )
    graph.add_edge("itinerary_agent", "final_response_agent")
    graph.add_edge("final_response_agent", END)

    checkpointer = checkpointer_manager.get() if use_checkpointer else None
    return graph.compile(checkpointer=checkpointer)


async def execute_travel_workflow(request_data: dict[str, Any]) -> dict[str, Any]:
    """Execute the LangGraph workflow and persist checkpoint under thread_id."""
    thread_id = request_data.get("thread_id") or f"trip_{uuid.uuid4().hex[:12]}"
    session_id = request_data.get("session_id") or f"sess_{uuid.uuid4().hex[:10]}"

    initial_state: TravelWorkflowState = {
        "thread_id": thread_id,
        "session_id": session_id,
        "request": request_data,
        "agent_trace": [],
        "warnings": [],
        "errors": [],
    }

    workflow = build_travel_workflow(use_checkpointer=True)
    config = {"configurable": {"thread_id": thread_id}}
    logger.info("Starting TripMate AI LangGraph workflow for thread_id=%s", thread_id)
    final_state = await workflow.ainvoke(initial_state, config=config)
    return final_state["final_response"]
