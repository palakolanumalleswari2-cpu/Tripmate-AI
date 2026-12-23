"""Database connection management, initialization, and CRUD helpers."""

from __future__ import annotations

import logging
from contextlib import contextmanager
from typing import Any, Generator, Optional

from sqlalchemy import create_engine, select, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, sessionmaker

from app.config import get_settings
from app.database.models import (
    Base,
    ConversationMessage,
    TravelPlanRecord,
    TravelRequestRecord,
    UserSession,
    WorkflowSession,
)

logger = logging.getLogger(__name__)

_engine = None
_SessionLocal: Optional[sessionmaker] = None


def get_engine():
    """Lazily initialize the SQLAlchemy engine."""
    global _engine, _SessionLocal
    if _engine is None:
        settings = get_settings()
        _engine = create_engine(
            settings.database_url,
            pool_pre_ping=True,
            pool_size=5,
            max_overflow=10,
        )
        _SessionLocal = sessionmaker(bind=_engine, autoflush=False, autocommit=False)
    return _engine


def init_database() -> bool:
    """Create tables if PostgreSQL is reachable. Returns True on success."""
    try:
        engine = get_engine()
        Base.metadata.create_all(bind=engine)
        logger.info("PostgreSQL tables verified/initialized.")
        return True
    except SQLAlchemyError as exc:
        logger.warning("Database initialization skipped (PostgreSQL unavailable): %s", exc)
        return False


def check_database_health() -> str:
    """Verify PostgreSQL connectivity for GET /health."""
    try:
        engine = get_engine()
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return "connected"
    except SQLAlchemyError as exc:
        logger.warning("Database health check failed: %s", exc)
        return "unavailable"


@contextmanager
def get_db_session() -> Generator[Session, None, None]:
    """Provide a transactional SQLAlchemy session."""
    if _SessionLocal is None:
        get_engine()
    assert _SessionLocal is not None
    session = _SessionLocal()
    try:
        yield session
        session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


def save_trip_to_db(request_data: dict[str, Any], response_data: dict[str, Any]) -> bool:
    """Persist session, request, generated plan, conversation log, and workflow state."""
    thread_id = response_data["thread_id"]
    session_id = response_data["session_id"]

    try:
        with get_db_session() as db:
            user_session = db.execute(
                select(UserSession).where(UserSession.session_id == session_id)
            ).scalar_one_or_none()
            if user_session is None:
                user_session = UserSession(session_id=session_id)
                db.add(user_session)
                db.flush()

            req_record = db.execute(
                select(TravelRequestRecord).where(TravelRequestRecord.thread_id == thread_id)
            ).scalar_one_or_none()
            if req_record is None:
                req_record = TravelRequestRecord(
                    thread_id=thread_id,
                    session_id=session_id,
                    origin=request_data["origin"],
                    destination=request_data["destination"],
                    departure_date=request_data["departure_date"],
                    return_date=request_data["return_date"],
                    travellers=request_data["travellers"],
                    duration_days=request_data["duration_days"],
                    budget=request_data["budget"],
                    currency=request_data.get("currency", "USD"),
                    preferences=request_data.get("preferences", ""),
                    special_requirements=request_data.get("special_requirements", ""),
                    natural_language_request=request_data.get("natural_language_request", ""),
                )
                db.add(req_record)
                db.flush()

            plan_record = db.execute(
                select(TravelPlanRecord).where(TravelPlanRecord.thread_id == thread_id)
            ).scalar_one_or_none()
            if plan_record is None:
                plan_record = TravelPlanRecord(
                    thread_id=thread_id,
                    plan_json=response_data,
                    total_estimated_cost=response_data["budget_breakdown"]["total_estimated"],
                    flight_data_status=response_data["flights"]["status"],
                    hotel_data_status=response_data["hotels"]["status"],
                )
                db.add(plan_record)
            else:
                plan_record.plan_json = response_data
                plan_record.total_estimated_cost = response_data["budget_breakdown"]["total_estimated"]

            db.add(
                ConversationMessage(
                    thread_id=thread_id,
                    role="user",
                    content=(
                        f"Plan a {request_data['duration_days']}-day trip from "
                        f"{request_data['origin']} to {request_data['destination']} "
                        f"for {request_data['travellers']} traveller(s) with budget "
                        f"{request_data.get('currency', 'USD')} {request_data['budget']}."
                    ),
                )
            )
            db.add(
                ConversationMessage(
                    thread_id=thread_id,
                    role="assistant",
                    content=response_data["overview"].get("summary", "Travel plan generated."),
                )
            )

            wf = db.execute(
                select(WorkflowSession).where(WorkflowSession.thread_id == thread_id)
            ).scalar_one_or_none()
            if wf is None:
                db.add(WorkflowSession(thread_id=thread_id, status="completed"))
            else:
                wf.status = "completed"

        return True
    except SQLAlchemyError as exc:
        logger.warning("Could not persist trip %s to PostgreSQL: %s", thread_id, exc)
        return False


def get_trip_by_thread_id(thread_id: str) -> Optional[dict[str, Any]]:
    """Retrieve a saved travel plan by LangGraph thread_id."""
    try:
        with get_db_session() as db:
            record = db.execute(
                select(TravelPlanRecord).where(TravelPlanRecord.thread_id == thread_id)
            ).scalar_one_or_none()
            return record.plan_json if record else None
    except SQLAlchemyError as exc:
        logger.warning("Failed to fetch thread %s: %s", thread_id, exc)
        return None
