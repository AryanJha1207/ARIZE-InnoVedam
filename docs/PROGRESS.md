# Ripple Intelligence — Implementation Progress

## Checklist (from IMPLEMENTATION_PLAN.md §13)

- [x] **P1 — FastAPI skeleton, auth, errors, CORS, auto-discovery, repo setup**
  - FastAPI app factory with auto-discovered routers
  - X-User header auth via `services/auth.set_directory`
  - ErrorResponse envelope (ApiError, 404, 422, 500)
  - CORS for `http://localhost:5173`
  - Public routes: `GET /api/health`, `GET /api/employees` (30 from workbook)
  - Placeholder routers: decisions, notifications, audit, admin
  - `services/decisions.py` stub with `get_decision_detail` (NotImplementedError)
  - `requirements.txt`, `.gitignore`, `.env.example`
  - 20 tests green (13 engine + 7 skeleton)
- [x] **P2 — Mock mode (MOCK_API=1) + fixture/contract tests**
  - `services/mock.py` serving all 22 contract endpoints (P0, P1, P2) via `contracts/fixtures/*.json`
  - 23 fixtures generated via `tools/make_fixtures.py` (22 contract + `error_unauthenticated.json`)
  - `contracts/API_CONTRACT.md` detailing contracts & status codes (201 for POST `/api/decisions`)
  - Error triggers (`__mock_invalid__` -> 409, `__mock_forbidden__` -> 403)
  - `Makefile` with `mock` and `test` targets
  - 46 tests green (13 engine + 7 skeleton + 26 contract & fixture validation tests)
- [ ] **P3 — SQLite persistence, repository layer**
- [ ] **P4 — Decision detail, impact endpoints**
- [ ] **P5 — Interpretation layer**
- [ ] **P6 — Benchmark runner**
- [ ] **P7 — Frontend: Decision Analysis**
- [ ] **P8 — Frontend: Impact Explorer (React Flow)**
- [ ] **P9 — Frontend: Action Centre + Dashboard + Audit**
- [ ] **P10 — Demo hardening**

## Log

### P1 — 2026-11-28
P1 done: skeleton; auth via `services/auth.set_directory`; routers auto-mounted with auth.
Built: `schemas.py`, `core/ingest.py`, `engine.py`, `split.py`, `test_engine.py`.
20 tests pass. Server starts and serves health + 30 employees.

### P2 — 2026-11-28
P2 done: Mock mode live with `MOCK_API=1`.
Built: `services/mock.py`, `tools/make_fixtures.py`, `contracts/fixtures/*.json` (23 files), `contracts/API_CONTRACT.md`, `Makefile`, `tests/test_api_contract.py`.
46 tests pass. Mock mode returns all fixtures with status 200/201/401/403/409.
