"""LangGraph PostgreSQL checkpointing configuration and fallback."""

from __future__ import annotations

import logging
from typing import Any

from langgraph.checkpoint.memory import MemorySaver

from app.config import get_settings

logger = logging.getLogger(__name__)


class CheckpointerManager:
    """Manages PostgreSQL checkpoint storage for LangGraph with graceful fallback."""

    def __init__(self) -> None:
        self._checkpointer: Any = None
        self._pool: Any = None
        self.backend_name: str = "uninitialized"

    def initialize(self) -> Any:
        """Attempt to connect PostgresSaver; fall back to MemorySaver if DB is offline."""
        if self._checkpointer is not None:
            return self._checkpointer

        settings = get_settings()
        try:
            from langgraph.checkpoint.postgres import PostgresSaver
            from psycopg_pool import ConnectionPool

            self._pool = ConnectionPool(
                conninfo=settings.checkpoint_database_url,
                max_size=10,
                kwargs={"autocommit": True, "prepare_threshold": 0},
            )
            saver = PostgresSaver(self._pool)
            saver.setup()
            self._checkpointer = saver
            self.backend_name = "postgresql"
            logger.info("LangGraph PostgreSQL checkpointer initialized.")
        except Exception as exc:
            logger.warning(
                "PostgreSQL checkpointer unavailable (%s). Using in-memory MemorySaver.",
                exc,
            )
            self._checkpointer = MemorySaver()
            self.backend_name = "memory_fallback"

        return self._checkpointer

    def get(self) -> Any:
        return self.initialize()

    def close(self) -> None:
        if self._pool is not None:
            try:
                self._pool.close()
            except Exception:
                pass
            self._pool = None


checkpointer_manager = CheckpointerManager()
