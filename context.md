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

#### Core & Domain (`backend/app/core/`)
- **[`backend/app/core/ingest.py`](file:///backend/app/core/ingest.py)**
  - *Handles:* Loading Excel workbook (`data/PS02_Ripple_Effect.xlsx`) via pandas/openpyxl, parsing 5 sheets into Pydantic models, building graph index (`prerequisite -> [dependents]`), referential integrity checks (`validate_org`).
  - *Key functions:* `Org.load(path)`, `validate_org(org)`.
  - *Ownership:* Owned by Core/B1. Do not break signatures.
- **[`backend/app/core/__init__.py`](file:///backend/app/core/__init__.py)**
  - Re-exports `Org`.

#### Engine & Logic (`backend/app/`)
- **[`backend/app/schemas.py`](file:///backend/app/schemas.py)**
  - *Handles:* Frozen Pydantic v2 data models with `extra="forbid"`.
  - *Models:* `Employee`, `WorkItem`, `Dependency`, `Decision`, `Rule`, `ImpactItem`, `Notification`, `AuditEvent`, `DecisionDetail`.
  - *Rule:* NEVER change schemas or types without an agreed contract diff.
- **[`backend/app/engine.py`](file:///backend/app/engine.py)**
  - *Handles:* Deterministic rule engine (`RippleEngine`). Implements BFS reachability (R2), recipient filtering (R3), clearance comparison (R4), reversal reconciliation (R5), and audit logging.
  - *Key class:* `RippleEngine(org)` with `.run_all()`, `.process_decision(decision_id)`.
- **[`backend/app/split.py`](file:///backend/app/split.py)**
  - *Handles:* Leakage-safe 80/20 train/holdout split (48 dev / 12 holdout) keeping reversal chains together.

#### Services Layer (`backend/app/services/`)
- **[`backend/app/services/auth.py`](file:///backend/app/services/auth.py)**
  - *Handles:* Swappable employee directory (`set_directory(fn)`). Provides FastAPI dependency `require_user(X-User)` verifying known employees and raising 401 `ApiError`.
  - *Edit here when:* Changing auth provider (workbook cache in P1, mock in P2, SQLite DB in P3).
- **[`backend/app/services/errors.py`](file:///backend/app/services/errors.py)**
  - *Handles:* `ApiError` exception and standard JSON envelope `error_body(code, message, details)`.
- **[`backend/app/services/orgcache.py`](file:///backend/app/services/orgcache.py)**
  - *Handles:* LRU-cached access to workbook `Org` to decouple routers from file loading and avoid circular imports.
- **[`backend/app/services/decisions.py`](file:///backend/app/services/decisions.py)**
  - *Handles:* High-level decision service. Currently contains `get_decision_detail(decision_id, viewer_id)` stub (raises `NotImplementedError`, filled in Prompt 4).
- *Future services (P2+):*
  - `services/mock.py` (Mock mode toggle and fixtures)
  - `repo.py` / `db.py` (SQLite persistence and SQL queries)

#### API Routers (`backend/app/api/`)
Auto-discovered by `app/main.py`. Any file exposing `router` is mounted with `X-User` auth; `public_router` is mounted without auth.
- **[`backend/app/api/org.py`](file:///backend/app/api/org.py)**
  - *Endpoints:* `GET /api/health` (public), `GET /api/employees` (public, returns 30 workbook employees).
- **[`backend/app/api/decisions.py`](file:///backend/app/api/decisions.py)**: Placeholder router for decision CRUD/approval/reversal (Prompt 4).
- **[`backend/app/api/notifications.py`](file:///backend/app/api/notifications.py)**: Placeholder router for recipient notification feed & transitions (Prompt 4).
- **[`backend/app/api/audit.py`](file:///backend/app/api/audit.py)**: Placeholder router for audit logs (Prompt 4).
- **[`backend/app/api/admin.py`](file:///backend/app/api/admin.py)**: Placeholder router for benchmark runner and DB reset (Prompt 6).
- *Note on `api/ai.py`:* Owned by B3 (LLM interpreter). Do NOT touch or overwrite.

#### Main Application (`backend/app/main.py`)
- **[`backend/app/main.py`](file:///backend/app/main.py)**
  - *Handles:* FastAPI factory `create_app()`, CORS for `http://localhost:5173`, global exception handlers for `ApiError`, `RequestValidationError`, `StarletteHTTPException`, and uncaught exceptions. Dynamically imports all modules in `app.api`.

---

### 📁 `backend/tests/` (Test Suite)
- **[`backend/tests/test_engine.py`](file:///backend/tests/test_engine.py)**: 13 unit tests covering R1–R5, idempotency, cycle safety, dangling references, and baseline metrics (202 action notifs, 19 reversals).
- **[`backend/tests/test_api_skeleton.py`](file:///backend/tests/test_api_skeleton.py)**: 7 integration tests for health, employee listing, X-User auth enforcement, error envelope formats, CORS preflight, and router discovery.
- **[`backend/pytest.ini`](file:///backend/pytest.ini)**: Pytest root config pointing to `backend/`.

---

### 📁 Data & Documentation
- **`data/PS02_Ripple_Effect.xlsx`**: Authoritative Excel dataset. 30 employees, 120 work items, 132 dependencies, 60 decisions.
- **`docs/PROGRESS.md`**: Implementation roadmap checklist (P1 through P10).
- **`requirements.txt`**: Standard dependencies (`fastapi`, `uvicorn[standard]`, `pydantic>=2`, `pandas`, `openpyxl`, `pytest`, `httpx`, `python-multipart`).
- **`.env.example`**: Config keys (`MOCK_API`, `LLM_ENABLED`, `LLM_PROVIDER`, `LLM_API_KEY`, `DB_PATH`).

---

## 3. Standard Developer & AI Workflow Commands

```bash
# 1. Run full test suite (must be run from backend/)
cd backend && python -m pytest -q

# 2. Run API server
cd backend && uvicorn app.main:app --port 8000

# 3. Test API with auth
curl -H "X-User: E001" http://localhost:8000/api/employees
```

## 4. Role Boundaries & Editing Rules
- **B2 (Integrator) edits:** `services/**`, `main.py`, `api/{org,decisions,notifications,audit,admin}.py`, `tests/test_api_*.py`, `docs/**`, `db.py`, `repo.py`.
- **Untouchable by B2:** `core/**`, `llm/**`, `interpret/**`, `api/ai.py` (B3), `frontend/**` (unless on frontend prompt), `data/PS02_Ripple_Effect.xlsx`.
- **Always keep sync:** After editing, ensure all existing tests pass and append progress to `docs/PROGRESS.md`.
