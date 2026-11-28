# Ripple Intelligence — Project Context & Codebase Map

> **Core Philosophy:** AI interprets · deterministic rules decide and execute · humans resolve uncertainty.

---

## 1. Domain & Rules Reference (R1–R5)
The system analyzes the downstream impact of approved business decisions on work items and employees using deterministic rules over a directed acyclic graph (DAG):

- **R1 (Approval Gate):** Only `Approved` decisions trigger impact discovery and notifications. `Draft` decisions are saved and audited with `held_no_action` (zero notifications).
- **R2 (Transitive Reachability):** Impact flows `prerequisite -> dependent` transitively starting from `root_work_id` (depth 0, root included).
- **R3 (Recipient Selection):** Distinct owners of **Open** affected work items receive notifications. **Closed items are traversed (pass-through) but do not generate notifications for their owners.** Exactly one notification per distinct owner per decision.
- **R4 (Clearance & Redaction):** `Internal` (rank 0) < `Confidential` (rank 1). If decision visibility is `Confidential` and employee clearance is `Internal`, strip decision content and provide only safe action context.
- **R5 (Reversals):** Decisions with `reverses_id` reuse the exact scope of the target decision. `Pending` actions are marked `Withdrawn`; actions in `Acknowledged`/`InProgress`/`Completed` are marked `ReviewRequired`. Send correction notifications to original recipients.

---

## 2. Directory & File Index

### 📁 `backend/app/` (Application Source)

#### Database & Persistence (`backend/app/db.py`, `backend/app/repo.py`) *(P3)*
- **[`backend/app/db.py`](file:///backend/app/db.py)**
  - *Handles:* SQLite setup with WAL mode, foreign keys, 30s busy timeout, and raw transaction management (`isolation_level=None`).
  - *Key functions:* `connect(path=None)`, `tx(conn)` context manager (BEGIN IMMEDIATE / COMMIT / ROLLBACK), `get_db()` FastAPI dependency, `init_db(conn)`, `reset_derived(conn)`.
  - *Schema (10 tables + counters):* `employees`, `work_items`, `dependencies`, `decisions`, `decision_impacts`, `decision_excluded`, `notifications`, `action_logs`, `audit_logs`, `review_queue`, `counters`. Triggers prevent UPDATE/DELETE on `audit_logs`.
- **[`backend/app/repo.py`](file:///backend/app/repo.py)**
  - *Handles:* Thin SQL helpers returning dicts/Pydantic models. No business logic, no ORM.
  - *Key functions:* `load_org_rows`, `get_employee`, `list_employees`, `list_work_items`, `list_dependencies`, `insert_decision`, `get_decision`, `list_decisions`, `update_decision`, `next_id`, `append_audit`, `list_audit`, `save_impact`, `load_impact`, `insert_notification` (with idempotency check), `get_notification`, `list_notifications`, `update_notification`, `insert_action_log`, `insert_review`, `list_reviews`, `now_iso()`.

#### Core & Ingest (`backend/app/core/`)
- **[`backend/app/core/ingest.py`](file:///backend/app/core/ingest.py)**
  - *Handles:* Loading Excel workbook (`data/PS02_Ripple_Effect.xlsx`) via pandas/openpyxl, parsing 5 sheets into Pydantic models, building graph index (`prerequisite -> [dependents]`), referential integrity checks (`validate_org`).
  - *Key functions:* `Org.load(path)`, `validate_org(org)`.
- **[`backend/app/core/__init__.py`](file:///backend/app/core/__init__.py)**
  - Re-exports `Org`.

#### Engine & Logic (`backend/app/`)
- **[`backend/app/schemas.py`](file:///backend/app/schemas.py)**
  - *Handles:* Frozen Pydantic v2 data models with `extra="forbid"`.
  - *Models:* `Employee`, `WorkItem`, `Dependency`, `Decision`, `Rule`, `ImpactItem`, `Notification`, `AuditEvent`, `DecisionDetail`, `DecisionSummary`, `Issue`, `ImportReport`, `OrgSummary`, `DashboardCounts`, `GraphNode`, `GraphEdge`, `ProgramGraph`, `InterpretResult`, `ExplainResponse`, `BenchmarkResult`, `ErrorDetail`, `ErrorResponse`.
- **[`backend/app/engine.py`](file:///backend/app/engine.py)**
  - *Handles:* Deterministic rule engine (`RippleEngine`). Implements BFS reachability (R2), recipient filtering (R3), clearance comparison (R4), reversal reconciliation (R5), and audit logging.
  - *Key class:* `RippleEngine(org)` with `.run_all()`, `.process_decision(decision_id)`.
- **[`backend/app/split.py`](file:///backend/app/split.py)**
  - *Handles:* Leakage-safe 80/20 train/holdout split (48 dev / 12 holdout) keeping reversal chains together.

#### Services Layer (`backend/app/services/`)
- **[`backend/app/services/importer.py`](file:///backend/app/services/importer.py)** *(P3)*
  - *Handles:* Workbook import logic. Validates workbook before touching DB (`validate_org`); raises 422 `import_blocked` on validation error. Wipes derived state and loads org + 60 decisions (`processed=0`, `imported_status=status`) atomically in one transaction. Invalidates Org cache.
- **[`backend/app/services/orgcache.py`](file:///backend/app/services/orgcache.py)** *(Updated P3)*
  - *Handles:* Cached `Org` instances built from DB rows (Option (a)). Cache key `(db_path, import_counter)` invalidated on import or reset via `invalidate()`. Contains fallback `workbook_employees()` for mock mode.
- **[`backend/app/services/mock.py`](file:///backend/app/services/mock.py)** *(P2)*
  - *Handles:* Mock API router serving all endpoints in `contracts/API_CONTRACT.md` from `contracts/fixtures/*.json`. Supports test error triggers (`__mock_invalid__` -> 409, `__mock_forbidden__` -> 403).
- **[`backend/app/services/auth.py`](file:///backend/app/services/auth.py)**
  - *Handles:* Swappable employee directory (`set_directory(fn)`). Provides FastAPI dependency `require_user(X-User)` verifying known employees and raising 401 `ApiError`. Connected to DB by `main.py`.
- **[`backend/app/services/errors.py`](file:///backend/app/services/errors.py)**
  - *Handles:* `ApiError` exception and standard JSON envelope `error_body(code, message, details)`.
- **[`backend/app/services/decisions.py`](file:///backend/app/services/decisions.py)**
  - *Handles:* High-level decision service. Currently contains `get_decision_detail(decision_id, viewer_id)` stub (raises `NotImplementedError`, filled in Prompt 4).

#### API Routers (`backend/app/api/`)
Auto-discovered by `app/main.py`. Any file exposing `router` is mounted with `X-User` auth; `public_router` is mounted without auth.
- **[`backend/app/api/admin.py`](file:///backend/app/api/admin.py)**: `POST /api/import` accepts optional file upload to reseed DB.
- **[`backend/app/api/org.py`](file:///backend/app/api/org.py)**: `GET /api/health` (public), `GET /api/employees` (public, reads DB via `repo.list_employees` with workbook fallback).
- **[`backend/app/api/decisions.py`](file:///backend/app/api/decisions.py)**: Placeholder router for decision CRUD/approval/reversal (Prompt 4).
- **[`backend/app/api/notifications.py`](file:///backend/app/api/notifications.py)**: Placeholder router for recipient notification feed & transitions (Prompt 4).
- **[`backend/app/api/audit.py`](file:///backend/app/api/audit.py)**: Placeholder router for audit logs (Prompt 4).
- *Note on `api/ai.py`:* Owned by B3 (LLM interpreter). Do NOT touch or overwrite.

#### Main Application (`backend/app/main.py`)
- **[`backend/app/main.py`](file:///backend/app/main.py)**
  - *Handles:* FastAPI factory `create_app()`, CORS for `http://localhost:5173`, exception handlers, and auto-discovery.
  - *DB Auto-Seeding:* On non-mock startup, calls `ensure_seeded()` (creates schema and imports default workbook if employees table is empty).
  - *Mock branch:* When `MOCK_API == "1"`, bypasses real routers and mounts `mock_public_router` + `mock_router` without touching SQLite.

---

### 📁 Contracts & Fixtures (`contracts/`)
- **[`contracts/API_CONTRACT.md`](file:///contracts/API_CONTRACT.md)**: API specification for all 22 endpoints across P0/P1/P2/B3.
- **`contracts/fixtures/*.json`**: 23 canonical fixture files generated by [`tools/make_fixtures.py`](file:///tools/make_fixtures.py).

---

### 📁 `backend/tests/` (Test Suite)
- **[`backend/tests/conftest.py`](file:///backend/tests/conftest.py)** *(P3)*: Session-scoped template DB fixture + function-scoped isolated DB fixture (`db_env`), providing fast and clean database tests.
- **[`backend/tests/test_api_db.py`](file:///backend/tests/test_api_db.py)** *(P3)*: 9 tests for SQLite schema, append-only audit trigger, notification idempotency, atomic workbook import, corrupt workbook 422 rejection, and DB-backed auth.
- **[`backend/tests/test_api_contract.py`](file:///backend/tests/test_api_contract.py)**: 26 contract & fixture validation tests.
- **[`backend/tests/test_engine.py`](file:///backend/tests/test_engine.py)**: 13 unit tests covering R1–R5, idempotency, cycle safety, dangling references, and baseline metrics.
- **[`backend/tests/test_api_skeleton.py`](file:///backend/tests/test_api_skeleton.py)**: 7 integration tests for health, employee listing, X-User auth enforcement, error envelope formats, CORS preflight, and router discovery.
- **[`backend/pytest.ini`](file:///backend/pytest.ini)**: Pytest root config.

---

## 3. Standard Developer & AI Workflow Commands

```bash
# 1. Run all 55 tests
make test
# (or: cd backend && python -m pytest -q)

# 2. Run API in Mock Mode (frontend dev)
make mock
# (or: cd backend && MOCK_API=1 uvicorn app.main:app --port 8000)

# 3. Run API with SQLite Database
cd backend && uvicorn app.main:app --port 8000

# 4. Import / reseed workbook via API
curl -X POST -H "X-User: E001" http://localhost:8000/api/import
```

## 4. Role Boundaries & Editing Rules
- **B2 (Integrator) edits:** `services/**`, `main.py`, `api/{org,decisions,notifications,audit,admin}.py`, `tests/test_api_*.py`, `docs/**`, `db.py`, `repo.py`, `contracts/**`, `tools/make_fixtures.py`.
- **Untouchable by B2:** `core/**`, `llm/**`, `interpret/**`, `api/ai.py` (B3), `frontend/**` (unless on frontend prompt), `data/PS02_Ripple_Effect.xlsx`.
- **Always keep sync:** After editing, ensure all existing tests pass and append progress to `docs/PROGRESS.md` and `context.md`.
