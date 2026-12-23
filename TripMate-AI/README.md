# TripMate AI — Intelligent Multi-Agent Travel Planning and Recommendation System

TripMate AI converts natural-language travel requests into personalized, structured travel plans using **FastAPI**, **Groq LLM**, **LangChain**, **LangGraph**, **AviationStack**, **Tavily**, **PostgreSQL**, **SQLAlchemy**, **Jinja2**, and **Docker**.

## 1. Problem Statement & Objectives

Planning a multi-day trip requires coordinating flights, budget-aligned lodging, realistic daily pacing, and expense tracking across scattered websites. TripMate AI centralizes these tasks into four specialized AI agents coordinated by a checkpointed LangGraph workflow, while clearly distinguishing **verified live API data** from **AI-estimated planning figures**.

## 2. System Architecture

```mermaid
flowchart TD
    UI[HTML5 / CSS3 / JS / Jinja2 UI] -->|POST /plan-trip| API[FastAPI Backend]
    API --> VAL[Pydantic Validation & Error Handling]
    VAL --> WF[LangGraph StateGraph]
    WF --> A1[Agent 1: Flight Research Agent]
    A1 -->|AviationStack REST| AV[(AviationStack API)]
    A1 --> A2[Agent 2: Hotel Research Agent]
    A2 -->|Tavily Search REST| TV[(Tavily API)]
    A2 -->|Conditional Edge| A3[Agent 3: Itinerary Generation Agent]
    A3 -->|LangChain + Groq LLM| GQ[(Groq API)]
    A3 --> A4[Agent 4: Final Response Agent]
    WF <--> CP[(LangGraph PostgresSaver Checkpointer)]
    API <--> DB[(PostgreSQL via SQLAlchemy)]
    A4 --> API --> RES[Results Dashboard / Print PDF]
```

## 3. Technology Stack

- **Backend**: Python 3.11+, FastAPI, Pydantic v2, Uvicorn
- **Generative AI**: Groq LLM, LangChain, LangGraph, Prompt Engineering
- **External APIs**: AviationStack (flights), Tavily Search (hotels & destination research)
- **Database**: PostgreSQL 16, SQLAlchemy 2.0, `langgraph-checkpoint-postgres`
- **Frontend**: HTML5, CSS3, JavaScript, Jinja2 Templates
- **Deployment**: Docker, Dockerfile, Docker Compose

## 4. Database Schema

1. `user_sessions` — Anonymous or authenticated user session IDs and timestamps.
2. `travel_requests` — Origin, destination, dates, travellers, duration, budget, preferences, and unique `thread_id`.
3. `travel_plans` — Generated structured JSON travel plan, total estimated cost, and source verification flags.
4. `conversation_history` — User and assistant turn history for session continuation.
5. `workflow_sessions` — Execution status and last completed LangGraph node per `thread_id`.
6. LangGraph internal checkpoint tables automatically managed by `PostgresSaver.setup()`.

## 5. Folder Structure

```text
TripMate-AI/
├── app/
│   ├── main.py
│   ├── config.py
│   ├── agents/
│   │   ├── flight_agent.py
│   │   ├── hotel_agent.py
│   │   ├── itinerary_agent.py
│   │   └── response_agent.py
│   ├── workflow/
│   │   ├── graph.py
│   │   └── state.py
│   ├── database/
│   │   ├── db.py
│   │   ├── models.py
│   │   └── checkpoint.py
│   ├── services/
│   │   ├── flight_service.py
│   │   └── hotel_service.py
│   ├── schemas/
│   │   └── trip.py
│   ├── templates/
│   │   ├── index.html
│   │   └── results.html
│   └── static/
│       ├── css/style.css
│       └── js/script.js
├── tests/
│   ├── test_api.py
│   ├── test_agents.py
│   ├── test_workflow.py
│   └── test_database.py
├── .env.example
├── requirements.txt
├── Dockerfile
├── docker-compose.yml
└── README.md
```

## 6. Windows & Google Antigravity Setup

```powershell
# 1. Open TripMate-AI in Google Antigravity terminal
cd TripMate-AI

# 2. Verify Python 3.11+
python --version

# 3. Create & activate a virtual environment
python -m venv .venv
.venv\Scripts\Activate.ps1

# 4. Install dependencies
python -m pip install --upgrade pip
pip install -r requirements.txt

# 5. Configure environment variables
Copy-Item .env.example .env
# Edit .env with your GROQ_API_KEY, AVIATIONSTACK_API_KEY, TAVILY_API_KEY, and PostgreSQL credentials
```

## 7. Running Locally

```powershell
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Visit `http://127.0.0.1:8000` for the web UI and `http://127.0.0.1:8000/docs` for interactive Swagger API documentation.

## 8. Running with Docker Compose

```powershell
docker compose up --build
```

Services started:
- `db` — PostgreSQL 16 with persistent volume `postgres_data` and health check
- `web` — FastAPI + Uvicorn server on port `8000`

## 9. REST API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/health` | Backend health, DB status, checkpointer mode, and integration configuration flags |
| `POST` | `/plan-trip` | Validate request, execute 4-agent LangGraph workflow, persist to PostgreSQL |
| `GET` | `/trip/{thread_id}` | Retrieve a saved travel plan by LangGraph `thread_id` |
| `GET` | `/` | Render Jinja2 landing page and trip request form |
| `GET` | `/results` | Render Jinja2 travel results dashboard |

## 10. Running Tests

```powershell
pytest -v
```

## 11. Security & Honesty Principles

- Secret keys live exclusively in `.env` and are never exposed to frontend code or `/health`.
- AviationStack flights and Tavily hotel links are labeled **Verified Live** only when returned by the live APIs.
- Budget totals, nightly ranges, and itinerary timings are explicitly labeled **Estimated**.
- If PostgreSQL or an external API is unavailable, the backend degrades gracefully with clear warnings instead of crashing.

## 12. Limitations & Future Enhancements

- AviationStack free plans limit historical/future flight schedule queries and HTTPS support.
- Future enhancements: user authentication (JWT/OAuth), live currency conversion, interactive map routing, and multi-turn chat edits against checkpointed threads.

## 13. Task Completion Report

| Task | Description | Status | Verification |
|------|-------------|--------|--------------|
| 1.1 | Python env, folders, `requirements.txt` | Implemented | Python syntax checked (`py_compile`); install deps on target Windows host |
| 1.2 | `.env.example`, `config.py`, DB prerequisites | Implemented | Verified credential helpers & safe env loading |
| 2.1 | FastAPI app, REST endpoints, Pydantic models | Implemented | `app/main.py` & `app/schemas/trip.py` created |
| 2.2 | Error handling, logging, `/health` monitoring | Implemented | Global handlers & integration readiness checks |
| 2.3 | Groq LLM + LangChain prompt templates | Implemented | `app/agents/itinerary_agent.py` with structured JSON parsing |
| 3.1 | LangGraph workflow, shared state, conditional edge | Implemented | `app/workflow/graph.py` & `app/workflow/state.py` |
| 3.2 | Itinerary & Final Response agents | Implemented | Morning/afternoon/evening schedule + budget breakdown |
| 3.3 | AviationStack, Tavily, PostgreSQL, Checkpointing | Implemented | Service clients, SQLAlchemy models, `PostgresSaver` manager |
| 4.1 | Responsive TripMate AI landing UI & form | Implemented | Jinja2 templates + live React/Vite preview app |
| 4.2 | Frontend–backend REST integration & session handling | Implemented | `fetch` calls to `/plan-trip` and `/trip/{thread_id}` |
| 4.3 | Results dashboard (overview, flights, hotels, itinerary, budget, print/PDF) | Implemented | Live React dashboard + Jinja2 results page |
| 5.1 | Agent & workflow tests | Written | `tests/test_agents.py`, `tests/test_workflow.py` (run `pytest` after `pip install`) |
| 5.2 | API & DB tests | Written | `tests/test_api.py`, `tests/test_database.py` |
| 5.3 | Dockerfile, `docker-compose.yml`, README | Implemented | Ready for `docker compose up --build` |
