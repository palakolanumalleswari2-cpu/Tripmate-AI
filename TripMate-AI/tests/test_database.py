"""Database schema and health check tests."""

from app.database.models import (
    Base,
    ConversationMessage,
    TravelPlanRecord,
    TravelRequestRecord,
    UserSession,
    WorkflowSession,
)
from app.database.checkpoint import CheckpointerManager


def test_sqlalchemy_tables_registered():
    table_names = set(Base.metadata.tables.keys())
    expected = {
        "user_sessions",
        "travel_requests",
        "travel_plans",
        "conversation_history",
        "workflow_sessions",
    }
    assert expected.issubset(table_names)


def test_checkpointer_graceful_fallback():
    manager = CheckpointerManager()
    saver = manager.initialize()
    assert saver is not None
    assert manager.backend_name in ("postgresql", "memory_fallback")
