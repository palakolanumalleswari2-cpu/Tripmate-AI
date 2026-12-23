"""FastAPI application entry point for TripMate AI."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates

from app.config import configure_logging, get_settings
from app.database.checkpoint import checkpointer_manager
from app.database.db import (
    check_database_health,
    get_trip_by_thread_id,
    init_database,
    save_trip_to_db,
)
from app.schemas.trip import HealthResponse, TripPlanResponse, TripRequest
from app.workflow.graph import execute_travel_workflow

settings = get_settings()
configure_logging(settings.log_level)
logger = logging.getLogger(__name__)

BASE_DIR = Path(__file__).resolve().parent
templates = Jinja2Templates(directory=str(BASE_DIR / "templates"))


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize PostgreSQL tables and LangGraph checkpointer on startup."""
    logger.info("Starting %s (%s mode)", settings.app_name, settings.app_env)
    init_database()
    checkpointer_manager.initialize()
    yield
    checkpointer_manager.close()
    logger.info("Shutting down %s", settings.app_name)


app = FastAPI(
    title="TripMate AI API",
    description="Intelligent Multi-Agent Travel Planning and Recommendation System",
    version="1.0.0",
    lifespan=lifespan,
)

app.mount("/static", StaticFiles(directory=str(BASE_DIR / "static")), name="static")

# In-memory fallback index when PostgreSQL is offline during local experiments
_memory_trips: dict[str, dict[str, Any]] = {}


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=422,
        content={
            "error": "Invalid travel request input.",
            "details": exc.errors(),
        },
    )


@app.exception_handler(Exception)
async def global_exception_handler(_request: Request, exc: Exception):
    logger.exception("Unhandled backend exception: %s", exc)
    return JSONResponse(
        status_code=500,
        content={
            "error": "An unexpected error occurred while processing your travel plan.",
        },
    )


@app.get("/", response_class=HTMLResponse)
async def home_page(request: Request):
    """Render the TripMate AI Jinja2 landing page."""
    return templates.TemplateResponse("index.html", {"request": request})


@app.get("/results", response_class=HTMLResponse)
async def results_page(request: Request):
    """Render the TripMate AI Jinja2 travel results page."""
    return templates.TemplateResponse("results.html", {"request": request})


@app.get("/health", response_model=HealthResponse)
async def health_check():
    """Return backend health and external integration readiness (no secret values)."""
    db_status = check_database_health()
    return HealthResponse(
        status="healthy" if db_status == "connected" else "degraded",
        service=settings.app_name,
        timestamp=datetime.now(timezone.utc),
        integrations={
            "groq_llm": "configured" if settings.has_groq() else "not_configured",
            "aviationstack": "configured" if settings.has_aviationstack() else "not_configured",
            "tavily": "configured" if settings.has_tavily() else "not_configured",
        },
        database=db_status,
        checkpointer=checkpointer_manager.backend_name,
    )


@app.post("/plan-trip", response_model=TripPlanResponse)
async def plan_trip(payload: TripRequest):
    """Run the 4-agent LangGraph travel planning workflow and store the session."""
    request_dict = payload.model_dump(mode="python")
    request_dict["departure_date"] = payload.departure_date.isoformat()
    request_dict["return_date"] = payload.return_date.isoformat()

    try:
        plan = await execute_travel_workflow(request_dict)
    except Exception as exc:
        logger.exception("Workflow execution failed: %s", exc)
        raise HTTPException(
            status_code=502,
            detail="Multi-agent workflow could not complete the request. Please try again.",
        ) from exc

    saved = save_trip_to_db(payload.model_dump(mode="python"), plan)
    if not saved:
        _memory_trips[plan["thread_id"]] = plan
        plan.setdefault("warnings", []).append(
            "PostgreSQL is currently unavailable; this trip is held in temporary server memory."
        )

    return plan


@app.get("/trip/{thread_id}", response_model=TripPlanResponse)
async def get_trip(thread_id: str):
    """Retrieve a previously generated travel plan by its LangGraph thread_id."""
    record = get_trip_by_thread_id(thread_id)
    if record is None:
        record = _memory_trips.get(thread_id)
    if record is None:
        raise HTTPException(
            status_code=404,
            detail=f"No travel planning session found for thread_id '{thread_id}'.",
        )
    return record
