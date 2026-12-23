"""Pydantic schemas for request validation and structured API responses."""

from __future__ import annotations

from datetime import date, datetime
from typing import Any, Literal, Optional
from pydantic import BaseModel, Field, model_validator


DataSourceStatus = Literal["verified_live", "estimated", "unavailable"]


class TripRequest(BaseModel):
    """Incoming travel planning request from the web UI or REST client."""

    origin: str = Field(..., min_length=2, max_length=120, description="Starting city or airport code")
    destination: str = Field(..., min_length=2, max_length=120, description="Destination city or country")
    departure_date: date = Field(..., description="Trip departure date (YYYY-MM-DD)")
    return_date: date = Field(..., description="Trip return date (YYYY-MM-DD)")
    travellers: int = Field(default=2, ge=1, le=20, description="Number of travellers")
    duration_days: Optional[int] = Field(default=None, ge=1, le=30, description="Trip duration in days")
    budget: float = Field(..., gt=0, description="Total travel budget in USD")
    currency: str = Field(default="USD", min_length=3, max_length=3)
    preferences: str = Field(
        default="Culture, local cuisine, scenic sights",
        max_length=500,
        description="Travel interests and pacing preferences",
    )
    special_requirements: str = Field(
        default="",
        max_length=500,
        description="Accessibility, dietary, or family requirements",
    )
    natural_language_request: str = Field(
        default="",
        max_length=1000,
        description="Optional free-text travel description",
    )
    thread_id: Optional[str] = Field(
        default=None,
        max_length=120,
        description="Existing workflow thread ID for session continuation",
    )
    session_id: Optional[str] = Field(
        default=None,
        max_length=120,
        description="Optional anonymous user session identifier",
    )

    @model_validator(mode="after")
    def validate_dates_and_duration(self) -> "TripRequest":
        if self.return_date < self.departure_date:
            raise ValueError("Return date must be on or after the departure date.")
        computed = (self.return_date - self.departure_date).days + 1
        if computed > 30:
            raise ValueError("Trip duration cannot exceed 30 days.")
        if self.duration_days is None:
            self.duration_days = computed
        return self


class FlightOption(BaseModel):
    airline: str
    flight_number: str
    departure_airport: str
    arrival_airport: str
    departure_time: str
    arrival_time: str
    status: str
    source_url: Optional[str] = None
    data_source: DataSourceStatus = "unavailable"


class FlightAgentOutput(BaseModel):
    status: DataSourceStatus
    summary: str
    flights: list[FlightOption] = Field(default_factory=list)
    notes: list[str] = Field(default_factory=list)


class HotelOption(BaseModel):
    name: str
    location: str
    tier: str
    highlights: str
    estimated_nightly_range: Optional[str] = None
    source_url: Optional[str] = None
    data_source: DataSourceStatus = "estimated"


class HotelAgentOutput(BaseModel):
    status: DataSourceStatus
    summary: str
    hotels: list[HotelOption] = Field(default_factory=list)
    notes: list[str] = Field(default_factory=list)


class DayItinerary(BaseModel):
    day_number: int
    date_label: str
    theme: str
    morning: list[str]
    afternoon: list[str]
    evening: list[str]
    attractions: list[str]
    estimated_day_cost: float


class BudgetBreakdown(BaseModel):
    flights: Optional[float] = None
    transportation: float
    local_transportation: Optional[float] = None
    accommodation: float
    food: float
    activities: float
    attraction_tickets: Optional[float] = None
    other: float
    total_estimated: float
    remaining_budget: Optional[float] = None
    budget_limit: float
    currency: str = "USD"
    within_budget: bool
    note: str = "Estimated planning figures, not verified live quotes."


class AgentTraceEntry(BaseModel):
    agent_name: str
    status: Literal["completed", "partial", "failed"]
    duration_ms: int
    detail: str


class TripPlanResponse(BaseModel):
    thread_id: str
    session_id: str
    created_at: datetime
    overview: dict[str, Any]
    flights: FlightAgentOutput
    hotels: HotelAgentOutput
    itinerary: list[DayItinerary]
    budget_breakdown: BudgetBreakdown
    final_recommendations: dict[str, list[str]]
    agent_trace: list[AgentTraceEntry]
    warnings: list[str] = Field(default_factory=list)
    verification_notice: str = (
        "Live flight schedules and hotel listings are only marked verified when returned "
        "by AviationStack or Tavily. All budget figures and itinerary timings are AI estimates."
    )


class HealthResponse(BaseModel):
    status: Literal["healthy", "degraded"]
    service: str
    timestamp: datetime
    integrations: dict[str, str]
    database: str
    checkpointer: str
