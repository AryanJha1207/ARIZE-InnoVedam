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
- **[`backend/app/services/mock.py`](file:///backend/app/services/mock.py)** *(P2)*
  - *Handles:* Mock API router and lazy fixture loader `fx(name)`. Serves all endpoints in `contracts/API_CONTRACT.md` from `contracts/fixtures/*.json`. Supports test error triggers (`__mock_invalid__` -> 409, `__mock_forbidden__` -> 403).
  - *Key exports:* `mock_public_router`, `mock_router`, `employees_by_id()`.
- **[`backend/app/services/auth.py`](file:///backend/app/services/auth.py)**
  - *Handles:* Swappable employee directory (`set_directory(fn)`). Provides FastAPI dependency `require_user(X-User)` verifying known employees and raising 401 `ApiError`.
- **[`backend/app/services/errors.py`](file:///backend/app/services/errors.py)**
  - *Handles:* `ApiError` exception and standard JSON envelope `error_body(code, message, details)`.
- **[`backend/app/services/orgcache.py`](file:///backend/app/services/orgcache.py)**
  - *Handles:* LRU-cached access to workbook `Org` to decouple routers from file loading and avoid circular imports.
- **[`backend/app/services/decisions.py`](file:///backend/app/services/decisions.py)**
  - *Handles:* High-level decision service. Currently contains `get_decision_detail(decision_id, viewer_id)` stub (raises `NotImplementedError`, filled in Prompt 4).

#### API Routers (`backend/app/api/`)
Auto-discovered by `app/main.py`. Any file exposing `router` is mounted with `X-User` auth; `public_router` is mounted without auth.
- **[`backend/app/api/org.py`](file:///backend/app/api/org.py)**: `GET /api/health` (public), `GET /api/employees` (public, returns 30 workbook employees).
- **[`backend/app/api/decisions.py`](file:///backend/app/api/decisions.py)**: Placeholder router for decision CRUD/approval/reversal (Prompt 4).
- **[`backend/app/api/notifications.py`](file:///backend/app/api/notifications.py)**: Placeholder router for recipient notification feed & transitions (Prompt 4).
- **[`backend/app/api/audit.py`](file:///backend/app/api/audit.py)**: Placeholder router for audit logs (Prompt 4).
- **[`backend/app/api/admin.py`](file:///backend/app/api/admin.py)**: Placeholder router for benchmark runner and DB reset (Prompt 6).
- *Note on `api/ai.py`:* Owned by B3 (LLM interpreter). Do NOT touch or overwrite.

#### Main Application (`backend/app/main.py`)
- **[`backend/app/main.py`](file:///backend/app/main.py)**
  - *Handles:* FastAPI factory `create_app()`, CORS for `http://localhost:5173`, exception handlers, and auto-discovery.
  - *Mock branch:* When `MOCK_API == "1"`, bypasses real routers and mounts `mock_public_router` + `mock_router`.

---

### 📁 Contracts & Fixtures (`contracts/`)
- **[`contracts/API_CONTRACT.md`](file:///contracts/API_CONTRACT.md)**: API specification for all 22 endpoints across P0/P1/P2/B3.
- **`contracts/fixtures/*.json`**: 23 canonical fixture files:
  - `employees.json`, `import_report.json`, `org_summary.json`, `dashboard.json`
  - `graph_P008_as_E012.json`, `interpret_ok.json`, `interpret_needs_clarification.json`
  - `decision_detail_draft_created.json`, `decision_detail_B010_reversal_E030.json`, `decision_detail_B008_decider_E030_after_reversal.json`, `decision_detail_B008_internal_viewer_E012.json`, `decision_preview_draft.json`
  - `decisions_list_as_E012.json`, `explain_response.json`
  - `notifications_B008_before_reversal.json`, `notifications_mine_E012.json`, `notification_transition_response.json`
  - `audit_B008_B010_as_decider.json`, `audit_B008_B010_as_E012.json`, `benchmark_holdout_example.json`
  - `error_invalid_transition.json`, `error_forbidden.json`, `error_unauthenticated.json` (the 23rd extra fixture file).
- **[`tools/make_fixtures.py`](file:///tools/make_fixtures.py)**: Deterministic generator for all 23 fixtures.

---

### 📁 `backend/tests/` (Test Suite)
- **[`backend/tests/test_api_contract.py`](file:///backend/tests/test_api_contract.py)** *(P2)*: 26 tests verifying every fixture file validates against its Pydantic model via `TypeAdapter`, every mock endpoint returns matching fixtures/status codes (201 for POST `/api/decisions`), and error triggers work.
- **[`backend/tests/test_engine.py`](file:///backend/tests/test_engine.py)**: 13 unit tests covering R1–R5, idempotency, cycle safety, dangling references, and baseline metrics.
- **[`backend/tests/test_api_skeleton.py`](file:///backend/tests/test_api_skeleton.py)**: 7 integration tests for health, employee listing, X-User auth enforcement, error envelope formats, CORS preflight, and router discovery.
- **[`backend/pytest.ini`](file:///backend/pytest.ini)**: Pytest root config.

---

### 📁 Data & Configuration
- **`data/PS02_Ripple_Effect.xlsx`**: Authoritative Excel dataset.
- **`Makefile`**: Standard shortcuts (`make mock` to run MOCK_API=1 server, `make test` to run pytest).
- **`docs/PROGRESS.md`**: Implementation roadmap checklist (P1 and P2 completed).
- **`requirements.txt`**: Project dependencies.
- **`.env.example`**: Config keys (`MOCK_API`, `LLM_ENABLED`, `LLM_PROVIDER`, `LLM_API_KEY`, `DB_PATH`).

---

## 3. Standard Developer & AI Workflow Commands

```bash
# 1. Run all 46 tests
make test
# (or: cd backend && python -m pytest -q)

# 2. Run API in Mock Mode (frontend dev)
make mock
# (or: cd backend && MOCK_API=1 uvicorn app.main:app --port 8000)

# 3. Test API with auth
curl -H "X-User: E012" http://localhost:8000/api/decisions
```

## 4. Role Boundaries & Editing Rules
- **B2 (Integrator) edits:** `services/**`, `main.py`, `api/{org,decisions,notifications,audit,admin}.py`, `tests/test_api_*.py`, `docs/**`, `db.py`, `repo.py`, `contracts/**`, `tools/make_fixtures.py`.
- **Untouchable by B2:** `core/**`, `llm/**`, `interpret/**`, `api/ai.py` (B3), `frontend/**` (unless on frontend prompt), `data/PS02_Ripple_Effect.xlsx`.
- **Always keep sync:** After editing, ensure all existing tests pass and append progress to `docs/PROGRESS.md` and `context.md`.
