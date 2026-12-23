"""SQLAlchemy database models for TripMate AI persistence."""

from __future__ import annotations

from datetime import datetime, timezone
from sqlalchemy import JSON, Date, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


class UserSession(Base):
    """Anonymous or authenticated user session record."""

    __tablename__ = "user_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    session_id: Mapped[str] = mapped_column(String(120), unique=True, index=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    last_active_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow)

    requests: Mapped[list["TravelRequestRecord"]] = relationship(back_populates="session")


class TravelRequestRecord(Base):
    """Stored travel planning requests submitted by users."""

    __tablename__ = "travel_requests"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    thread_id: Mapped[str] = mapped_column(String(120), unique=True, index=True, nullable=False)
    session_id: Mapped[str] = mapped_column(
        String(120), ForeignKey("user_sessions.session_id"), index=True, nullable=False
    )
    origin: Mapped[str] = mapped_column(String(120), nullable=False)
    destination: Mapped[str] = mapped_column(String(120), nullable=False)
    departure_date: Mapped[datetime] = mapped_column(Date, nullable=False)
    return_date: Mapped[datetime] = mapped_column(Date, nullable=False)
    travellers: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    duration_days: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    budget: Mapped[float] = mapped_column(Float, nullable=False)
    currency: Mapped[str] = mapped_column(String(8), nullable=False, default="USD")
    preferences: Mapped[str] = mapped_column(Text, default="")
    special_requirements: Mapped[str] = mapped_column(Text, default="")
    natural_language_request: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    session: Mapped[UserSession] = relationship(back_populates="requests")
    plan: Mapped["TravelPlanRecord | None"] = relationship(back_populates="request", uselist=False)


class TravelPlanRecord(Base):
    """Generated structured multi-agent travel plan linked to a request."""

    __tablename__ = "travel_plans"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    thread_id: Mapped[str] = mapped_column(
        String(120), ForeignKey("travel_requests.thread_id"), unique=True, index=True, nullable=False
    )
    plan_json: Mapped[dict] = mapped_column(JSON, nullable=False)
    total_estimated_cost: Mapped[float] = mapped_column(Float, default=0.0)
    flight_data_status: Mapped[str] = mapped_column(String(32), default="unavailable")
    hotel_data_status: Mapped[str] = mapped_column(String(32), default="estimated")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    request: Mapped[TravelRequestRecord] = relationship(back_populates="plan")


class ConversationMessage(Base):
    """Conversation history for session continuation and refinement."""

    __tablename__ = "conversation_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    thread_id: Mapped[str] = mapped_column(String(120), index=True, nullable=False)
    role: Mapped[str] = mapped_column(String(32), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class WorkflowSession(Base):
    """Metadata tracking LangGraph workflow checkpoint execution."""

    __tablename__ = "workflow_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    thread_id: Mapped[str] = mapped_column(String(120), unique=True, index=True, nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="completed")
    last_node: Mapped[str] = mapped_column(String(64), default="final_response_agent")
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow)
