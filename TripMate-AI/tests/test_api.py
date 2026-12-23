"""API endpoint and Pydantic validation tests for TripMate AI."""

from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_health_endpoint():
    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["service"] == "TripMate AI"
    assert body["status"] in ("healthy", "degraded")
    assert "integrations" in body
    assert "groq_llm" in body["integrations"]


def test_plan_trip_rejects_invalid_dates():
    response = client.post(
        "/plan-trip",
        json={
            "origin": "New York",
            "destination": "Kyoto",
            "departure_date": "2026-10-10",
            "return_date": "2026-10-05",
            "travellers": 2,
            "budget": 2500,
        },
    )
    assert response.status_code == 422


def test_plan_trip_rejects_negative_budget():
    response = client.post(
        "/plan-trip",
        json={
            "origin": "London",
            "destination": "Rome",
            "departure_date": "2026-11-01",
            "return_date": "2026-11-04",
            "travellers": 2,
            "budget": -100,
        },
    )
    assert response.status_code == 422


def test_get_missing_trip_returns_404():
    response = client.get("/trip/nonexistent_thread_999999")
    assert response.status_code == 404
