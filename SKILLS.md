# Skills & Technologies — ARIZE-InnoVedam (Ripple Intelligence)

This document captures the technical skills, frameworks, and tools used in this project.

---

## Backend (Python 3.11+)

### Core Framework
- **FastAPI** — Modern, fast web framework for building APIs
- **Uvicorn** — ASGI server for running FastAPI applications
- **Pydantic v2** — Data validation and settings management using Python type hints

### Database
- **SQLite** (with WAL mode) — Lightweight, file-based relational database
- **Plain `sqlite3`** — Native Python driver (no ORM)
- Custom connection pooling & transaction management (`db.py`)

### Data Processing
- **pandas** — Excel workbook ingestion (`PS02_Ripple_Effect.xlsx`)
- **openpyxl** — Excel file reading engine for pandas

### Testing
- **pytest** — Test framework (114 tests passing)
- **pytest-asyncio** — Async test support

### Architecture Patterns
- **Modular Monolith** — Single deployable unit with clean layer separation
- **Repository Pattern** — Thin SQL helpers (`repo.py`), no business logic
- **Deterministic Rule Engine** — BFS graph traversal, no ML in core logic
- **Append-only Audit Log** — SQLite triggers enforce immutability

---

## Frontend (React 18 + Vite)

### Core
- **React 18** — Component-based UI library
- **Vite** — Fast build tool and dev server
- **TypeScript** — Type-safe JavaScript

### Visualization
- **React Flow** — Interactive node/edge graph for Impact Explorer

### Styling
- **CSS Modules / Vanilla CSS** — Component-scoped styling
- **CSS Variables** — Theming support

### State Management
- **React Context + Hooks** — Lightweight global state (no Redux/Zustand)

### HTTP Client
- **fetch API** (native) — Custom wrapper with `X-User` auth header

---

## Development Tools

### Build & Scripts
- **Make** — Task automation (`Makefile`)
- **Bash** — Smoke test scripts (`scripts/smoke.sh`)

### Code Quality
- **Type hints everywhere** — Full Pydantic + Python typing
- **Frozen Pydantic models** — `extra="forbid"` for contract safety

### Graph Analysis (External Tool)
- **graphify** — AST-based codebase knowledge graph generator
  - Output: `graphify-out/graph.html` (interactive), `graphify-out/graph.json` (GraphRAG-ready)

---

## Key Algorithms Implemented

| Rule | Description | Implementation |
|------|-------------|----------------|
| **R1** | Approval Gate | Only `Approved` decisions trigger notifications |
| **R2** | Transitive Reachability | BFS from `root_work_id` (prerequisite → dependent) |
| **R3** | Recipient Selection | Distinct owners of **Open** affected work items |
| **R4** | Clearance & Redaction | `Internal` (0) < `Confidential` (1) — strip content if uncleared |
| **R5** | Reversals | Reuse stored scope; `Pending`→`Withdrawn`, active→`ReviewRequired` |

---

## Project-Specific Skills (Domain Knowledge)

- **Decision Intelligence** — Turning approved decisions into explainable impact analysis
- **Graph Traversal** — DAG reachability with cycle safety
- **Confidentiality-Aware Systems** — Redaction at rest and in transit (before LLM)
- **Audit-First Design** — Immutable event log with triggers
- **Idempotency Engineering** — SHA-256 keys for duplicate-safe processing
- **Reversal Reconciliation** — State machine for action withdrawal/review

---

## Optional / Extensibility Points

| Component | Status | Notes |
|-----------|--------|-------|
| **LLM Interpreter** | Stub (B3-owned) | Tiered: structured → regex → LLM fallback |
| **Message Polishing** | Optional | `LLM_ENABLED=1` enables; deterministic fallback always works |
| **Multi-tenancy** | Schema-ready | `tenant_id` on all tables (constant `"default"`) |
| **Policy as Data** | Designed | Clearance ranks, traversal rules, recipient strategy as config |

---

## Environment Variables

| Variable | Default | Purpose |
|----------|---------|---------|
| `MOCK_API` | `0` | Serve contract fixtures instead of live DB |
| `LLM_ENABLED` | `0` | Enable LLM message polishing |
| `LLM_PROVIDER` | `""` | `gemini`, `openai`, `anthropic` |
| `LLM_API_KEY` | `""` | API key for LLM provider |
| `DB_PATH` | `ripple.db` | SQLite database file path |

---

## Quick Commands

```bash
# Setup
make setup

# Run all tests (114 pass)
make test

# Start dev servers (backend :8000, frontend :5173)
make dev

# Run in mock mode (no DB needed)
make mock

# HTTP smoke test against live server
make smoke

# Import workbook & replay all decisions
make import-replay

# Regenerate codebase knowledge graph
python3 -m graphify update .
```

---

## Role Boundaries

| Role | Owns | Doesn't Touch |
|------|------|---------------|
| **B2 (Integrator)** | `services/**`, `api/**`, `main.py`, `db.py`, `repo.py`, `tests/**`, `docs/**`, `contracts/**` | `core/**`, `llm/**`, `interpret/**`, `api/ai.py`, `frontend/**` |
| **B3 (LLM/AI)** | `api/ai.py`, interpreter, LLM adapter | Everything else |

---

*Generated from codebase analysis. Update when stack changes.*