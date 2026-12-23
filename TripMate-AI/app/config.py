"""Application configuration and secure environment loading for TripMate AI."""

from __future__ import annotations

import logging
from functools import lru_cache
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Strongly typed environment configuration loaded from .env."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # Application
    app_name: str = Field(default="TripMate AI")
    app_env: str = Field(default="development")
    app_debug: bool = Field(default=True)
    app_host: str = Field(default="0.0.0.0")
    app_port: int = Field(default=8000)
    log_level: str = Field(default="INFO")

    # LLM (Groq)
    groq_api_key: str = Field(default="")
    groq_model: str = Field(default="llama-3.3-70b-versatile")

    # External APIs
    aviationstack_api_key: str = Field(default="")
    aviationstack_base_url: str = Field(default="http://api.aviationstack.com/v1")
    tavily_api_key: str = Field(default="")

    # Database
    database_url: str = Field(
        default="postgresql+psycopg://tripmate:change_me@localhost:5432/tripmate_db"
    )
    checkpoint_database_url: str = Field(
        default="postgresql://tripmate:change_me@localhost:5432/tripmate_db"
    )

    def has_groq(self) -> bool:
        return bool(self.groq_api_key and not self.groq_api_key.startswith("your_"))

    def has_aviationstack(self) -> bool:
        return bool(
            self.aviationstack_api_key
            and not self.aviationstack_api_key.startswith("your_")
        )

    def has_tavily(self) -> bool:
        return bool(self.tavily_api_key and not self.tavily_api_key.startswith("your_"))


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached settings instance."""
    return Settings()


def configure_logging(level: str = "INFO") -> None:
    """Configure structured logging for backend debugging."""
    logging.basicConfig(
        level=getattr(logging, level.upper(), logging.INFO),
        format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
    )
