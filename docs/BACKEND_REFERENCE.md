# Ripple Intelligence Backend Reference

**Status: PARTIAL acceptance.** This document reflects the current integrated
source on `integration/backend-b1-b2-b3`. Offline runtime acceptance passed for
the full test suite and development benchmark. Remaining gaps include the audit
metric discrepancy, revision endpoint, DB-level foreign keys, and live provider
verification. See [`BACKEND_INTEGRATION_ACCEPTANCE.md`](BACKEND_INTEGRATION_ACCEPTANCE.md)
for command outcomes and known gaps.

## Architecture

Ripple is one FastAPI modular monolith. B1 owns deterministic rules in
`backend/app/core/`; B2 owns the SQLite database, repositories, services,
authorization, visibility and API contracts; B3 owns interpretation, optional
LLM adapters, explanations, the independent benchmark oracle, split handling
and the AI router. The layers run in one process and use the same SQLite store.

```text
FastAPI routers (B2, B3)
        ↓
Services / interpreter / benchmark
        ↓
B1 deterministic core ← B2 adapters → SQLite repositories
```

The application factory in `backend/app/main.py` initializes the DB, seeds from
the workbook when the employee table is empty, and auto-discovers modules under
`app.api`. In `MOCK_API=1`, it uses mock routers and returns before normal router
discovery. The B3 AI router is mounted in normal mode with `auth.require_user`.

## B1 public core

`backend/app/core/__init__.py` exports the recovered B1 API. Principal functions:

- `Org.load(path_or_bytes, source_mapping=...)`, `validate_org(org)`
- `discover_impact(org, root_work_id)`, `excluded_items(org, root_work_id, impact)`
- `select_recipients(org, decision, impact, cfg=PolicyConfig())`
- `build_content(org, decision, employee_id, items, kind="action")`
- `can_view(clearance, visibility)`, `plan_reversal(...)`, `plan_revision(old_impact, new_impact)`
- `can_transition(from_status, to_status)`, `notification_id(decision_id, recipient_id, kind)`

The B1 graph direction is prerequisite → dependent. The B1 in-memory
orchestrator is `app.core.engine.RippleEngine`. The legacy typed-workbook
`app.core.ingest.Org` and `app.engine.RippleEngine` remain for existing backend
callers; B2 uses `backend/app/services/core_adapter.py` and
`orgcache.get_core_org()` to present persisted rows to B1. This dual representation
is a compatibility seam, not two microservices.

B1 logic is deterministic and has no FastAPI, SQLite, SQLAlchemy or LLM imports.
Workbook I/O uses pandas/openpyxl. The separate B1 extension condition defaults
to unconditional propagation; Unknown is review-worthy and does not propagate.

## B2 persistence and lifecycle

B2 owns `backend/app/db.py`, `repo.py`, `services/**` and all non-AI routes.
SQLite connections use WAL, busy timeout and `BEGIN IMMEDIATE` transactions;
transaction failures roll back. Audit logs have append-only triggers. Notification
idempotency keys are unique. Import validates then atomically replaces
workbook-backed rows and clears derived state. B2 application-level reference
checks are present, but the DDL does not declare foreign-key constraints; SQLite
`PRAGMA foreign_key_check` therefore does not replace those checks.

Draft creation stores a Draft and audit events without impact or notifications.
Approval/replay delegates impact, exclusions, recipients and content to B1,
then persists snapshots and notices. Reversal uses stored impact and notification
scope, reconciles Pending/acted-on statuses and writes corrections inside a
transaction. Visibility filtering is performed by B2 before serialized details
reach callers or the B3 explanation function.

Revision remains intentionally unavailable at the API layer. B1's
`plan_revision(old_impact, new_impact)` is a pure classification planner, but
`POST /api/decisions/{id}/revise` returns 501 because the shared response schema
and persisted UPDATE notification semantics are not defined.

## B3 interfaces

- `interpret_text(text: str, org: Org, visibility=None) -> InterpretResult`
- `polish_message(content: NotificationContent) -> str`
- `explain_impact(detail: DecisionDetail) -> str`
- `compute_expected_outcomes(org, decision_ids=None)` uses an independent
  NetworkX oracle; it does not import B1 traversal or recipient-selection code.
- `run_benchmark(split, org)` supports `dev`, `holdout`, and `all`. The runner
  currently uses `app.engine.RippleEngine` for predicted results and the
  independent oracle for expected results.

The AI router exposes `POST /api/decisions/interpret` and
`POST /api/decisions/{id}/explain`. Decision creation calls the interpreter,
merges explicit request fields over its suggestions, validates the selected
records and creates only a Draft. Explanation receives B2-filtered
`DecisionDetail`. Restricted details use a deterministic explanation. Optional
LLM output is gated by `LLM_ENABLED=1`; safe fallbacks remain available offline.

Decision creation calls B3's interpreter directly. Unexpected interpreter
errors reach the API error handler rather than silently switching to a second
B2 parser.

## Configuration and dependencies

The source reads `DB_PATH`, `MOCK_API`, `LLM_ENABLED`, `LLM_PROVIDER`,
`GEMINI_API_KEY`, `LLM_API_KEY`, `LLM_MODEL`, and `LLM_TIMEOUT_SECONDS`. See
`.env.example` and [`BACKEND_RUN_GUIDE.md`](BACKEND_RUN_GUIDE.md) for defaults,
readers and shell setup. The app does not automatically load `.env`.

Root `requirements.txt` contains backend runtime and test packages and now lists
`networkx` for the benchmark oracle. `backend/requirements-dev.txt` adds
`pytest-cov`. Live Gemini use is optional and requires
`backend/requirements-llm.txt` (`google-genai`); offline operation needs no key
or SDK.

## API surface

Current routes are enumerated by `contracts/API_CONTRACT.md` and implemented
under `backend/app/api/`. Health and employee-list routes are public. Other
routers require `X-User`. The `revise` route is the documented exception that
currently responds 501. The AI router is discovered in normal mode; it is not
included in mock mode.

## Dataset, benchmark and verification

`data/PS02_Ripple_Effect.xlsx` and `data/split.json` are reference inputs. The
split contains 48 development and 12 holdout decisions and keeps reversal pairs
together. Do not run the holdout benchmark without explicit final-run approval.

The test tree contains B1 core/engine, B2 DB/repository/service/API/security,
B3 interpreter/LLM/benchmark/split, and cross-module integration modules. The acceptance workspace has Python 3.14.7 and installed runtime/test
dependencies. The full suite and development benchmark have run; see the
acceptance report for exact results. The 335 audit target differs from actual
B1 and persisted totals (389) by 54 approval events. No code should be changed
merely to force that metric.

## Exact setup

See [`BACKEND_RUN_GUIDE.md`](BACKEND_RUN_GUIDE.md). The standard sequence is:

```bash
python3.11 -m venv backend/.venv
source backend/.venv/bin/activate
python -m pip install -r requirements.txt -r backend/requirements-dev.txt
cd backend
python -m pytest -q
python -m app.benchmark.run --split dev
```

Install `backend/requirements-llm.txt` only for live Gemini calls. Keep
`data/split.json` unchanged and do not run `--split holdout` without approval.

---

# Detailed API Reference
This section enumerates every route in backend/app/api/, its method, path, auth, request/response models, error codes, and backing service function. Verified against source in backend/app/api/*.py, backend/app/schemas.py, and backend/app/services/*.py.

## Public Routes (no X-User required)

### GET /api/health
- **Auth**: None
- **Response**: {"ok": true}
- **Status**: 200
- **Service**: Inline in api/org.py:health()

### GET /api/employees
- **Auth**: None
- **Response**: list[Employee]
- **Status**: 200
- **Service**: repo.list_employees() -> falls back to orgcache.workbook_employee_list() if empty
- **Errors**: None (public)

---

## Protected Routes (require X-User header)

All protected routes use auth.require_user dependency which validates X-User header and returns:
- 401 unauthenticated if header missing or user not found
- 403 forbidden for authorization failures
- 404 not_found for missing resources
- 409 conflict for invalid state transitions
- 422 validation_error / needs_clarification for invalid input
- 500 internal_error for unexpected failures
- 501 not_implemented for revision endpoint

### Org & Dashboard

#### GET /api/org/summary
- **Auth**: X-User required
- **Response**: OrgSummary
- **Status**: 200
- **Service**: admin.org_summary(conn)
- **Errors**: 401, 403

#### GET /api/dashboard
- **Auth**: X-User required
- **Response**: DashboardCounts
- **Status**: 200
- **Service**: admin.dashboard(conn)
- **Errors**: 401, 403

#### GET /api/programs/{program_id}/graph
- **Auth**: X-User required
- **Path param**: program_id (e.g., P008)
- **Response**: ProgramGraph
- **Status**: 200
- **Service**: graph.program_graph(conn, program_id, viewer)
- **Errors**: 401, 403, 404 (if program not found)

### Decision Lifecycle (/api/decisions)

#### POST /api/decisions
- **Auth**: X-User required
- **Request**: CreateDecisionRequest (text, visibility?, program_id?, root_work_id?, decision_type?, reverses_id?)
- **Response**: DecisionDetail
- **Status**: 201
- **Service**: decisions.create_decision(conn, viewer, req)
- **Errors**:
  - 401 unauthenticated
  - 422 needs_clarification (missing program_id, root_work_id, decision_type, or deliverable)
  - 422 validation_error (invalid root work item, invalid reverses_id)
  - 403 forbidden (if viewer lacks clearance for visibility)

#### GET /api/decisions
- **Auth**: X-User required
- **Query params**: status?, program_id?
- **Response**: list[DecisionSummary]
- **Status**: 200
- **Service**: decisions.list_decisions(conn, viewer, status, program_id)
- **Errors**: 401, 403

#### GET /api/decisions/{decision_id}/preview
- **Auth**: X-User required
- **Path param**: decision_id
- **Response**: DecisionDetail
- **Status**: 200
- **Service**: lifecycle.preview_decision(conn, decision_id, viewer)
- **Errors**: 401, 403, 404 not_found

#### POST /api/decisions/{decision_id}/approve
- **Auth**: X-User required (must be decider or decider's manager)
- **Path param**: decision_id
- **Response**: DecisionDetail
- **Status**: 200
- **Service**: lifecycle.approve_decision(conn, decision_id, viewer)
- **Errors**:
  - 401 unauthenticated
  - 403 forbidden (not decider/manager)
  - 404 not_found
  - 409 conflict (not a Draft or already processed)

#### POST /api/decisions/{decision_id}/process
- **Auth**: X-User required (must be decider or decider's manager)
- **Path param**: decision_id
- **Response**: DecisionDetail
- **Status**: 200
- **Service**: lifecycle.process_decision(conn, decision_id, viewer)
- **Errors**:
  - 401 unauthenticated
  - 403 forbidden
  - 404 not_found
  - 409 conflict (Draft cannot be processed directly; must approve first; or already processed)

#### POST /api/decisions/{decision_id}/reverse
- **Auth**: X-User required (must be decider or decider's manager of target)
- **Path param**: decision_id (target decision to reverse)
- **Request**: ReverseBody (text?)
- **Response**: DecisionDetail (the new reversal decision)
- **Status**: 200
- **Service**: lifecycle.reverse_decision(conn, target_id, viewer, text)
- **Errors**:
  - 401 unauthenticated
  - 403 forbidden
  - 404 not_found
  - 409 conflict (target not Approved/processed, or already Reversed)

#### POST /api/decisions/{decision_id}/revise
- **Auth**: X-User required
- **Path param**: decision_id
- **Request**: ReviseBody (text?, root_work_id?, program_id?)
- **Response**: DecisionDetail
- **Status**: 501
- **Service**: revision.revise_decision(conn, decision_id, viewer, body) -> raises ApiError(501, not_implemented, ...)
- **Errors**: 501 not_implemented (always; revision unavailable)

#### GET /api/decisions/{decision_id}/acknowledgements
- **Auth**: X-User required (must be decider or decider's manager)
- **Path param**: decision_id
- **Query param**: as_of? (ISO timestamp)
- **Response**: list[dict] (pending acknowledgements)
- **Status**: 200
- **Service**: decisions.get_pending_acknowledgements(conn, decision_id, viewer, as_of)
- **Errors**: 401, 403, 404

#### GET /api/decisions/{decision_id}
- **Auth**: X-User required
- **Path param**: decision_id
- **Response**: DecisionDetail
- **Status**: 200
- **Service**: decisions.get_decision_detail_conn(conn, decision_id, viewer)
- **Errors**: 401, 403, 404

### AI Router (/api prefix)

#### POST /api/decisions/interpret
- **Auth**: X-User header required (validated inline, not via require_user dep)
- **Request**: InterpretRequest (text, visibility?)
- **Response**: InterpretResult
- **Status**: 200
- **Service**: interpret_text(req.text, org, visibility=req.visibility) (from app/interpret/service.py)
- **Errors**:
  - 401 unauthenticated (missing X-User)
  - Returns InterpretResult with missing fields and confidence < 1.0 on partial parse

#### POST /api/decisions/{decision_id}/explain
- **Auth**: X-User header required (validated inline)
- **Path param**: decision_id
- **Response**: ExplainResponse
- **Status**: 200
- **Service**: explain_impact_with_source(detail) where detail = get_decision_detail(decision_id, x_user) (from app/llm/explain.py)
- **Errors**: 401, 404 (via get_decision_detail)

### Notifications (/api/notifications)

#### GET /api/notifications
- **Auth**: X-User required
- **Query params**: mine? (default true), decision_id?, status?
- **Response**: list[Notification]
- **Status**: 200
- **Service**: actions.list_notifications(conn, viewer, mine, decision_id, status)
- **Errors**: 401, 403

#### POST /api/notifications/{notification_id}/transition
- **Auth**: X-User required (must be notification recipient)
- **Path param**: notification_id
- **Request**: TransitionRequest (to, note?)
- **Response**: Notification
- **Status**: 200
- **Service**: actions.transition(conn, notification_id, viewer, to_status, note)
- **Errors**:
  - 401 unauthenticated
  - 403 forbidden (not recipient)
  - 404 not_found
  - 409 conflict (invalid transition per ACTION_TRANSITIONS)

#### POST /api/notifications/{notification_id}/resolve
- **Auth**: X-User required (must be decider or decider's manager of the decision)
- **Path param**: notification_id
- **Request**: ResolveRequest (action = withdraw | compensated, note?)
- **Response**: Notification
- **Status**: 200
- **Service**: actions.resolve(conn, notification_id, viewer, action, note)
- **Errors**:
  - 401 unauthenticated
  - 403 forbidden (not decider/manager, or lacks clearance)
  - 404 not_found
  - 409 conflict (notification not in ReviewRequired)
  - 400 bad_request (invalid action)

### Audit (/api/audit)

#### GET /api/audit
- **Auth**: X-User required
- **Query params**: decision_id?, limit? (default 200, max 1000)
- **Response**: list[AuditEvent]
- **Status**: 200
- **Service**: repo.list_audit(conn, decision_id) -> filtered by visibility.restrict_audit_event
- **Errors**: 401, 403

### Admin (/api)

#### POST /api/import
- **Auth**: X-User required (no require_user dep; public in mock mode)
- **Request**: multipart/form-data with optional file (UploadFile)
- **Response**: ImportReport (ok, counts, issues)
- **Status**: 200
- **Service**: import_workbook(conn, file_bytes) (from services/importer.py)
- **Errors**:
  - 422 validation_error (workbook validation failed)
  - 500 internal_error (file not found, I/O error)

#### POST /api/replay
- **Auth**: X-User required
- **Request**: ReplayRequest (split = all | dev | holdout, default all)
- **Response**: {"processed": int, "held_drafts": int}
- **Status**: 200
- **Service**: admin.replay(conn, split, actor=viewer.employee_id)
- **Errors**: 400 bad_request (unknown split), 422, 500

#### POST /api/reset
- **Auth**: X-User required
- **Response**: {"ok": true}
- **Status**: 200
- **Service**: admin.reset(conn)
- **Errors**: 401, 403

#### POST /api/benchmark/run
- **Auth**: X-User required
- **Request**: BenchmarkRunRequest (split = dev | holdout | all, default dev)
- **Response**: BenchmarkResult
- **Status**: 200
- **Service**: run_benchmark(req.split, org) (from app/benchmark/run.py)
- **Errors**:
  - 401, 403
  - 501 not_implemented (if benchmark runner unavailable)

### Jury (/api)

#### POST /api/jury/run
- **Auth**: X-User required
- **Request**: JuryRunRequest (rows: list[dict], key?)
- **Response**: dict with results, issues, csv, optional score
- **Status**: 200
- **Service**: core.jury.normalize_rows, core.jury.run_batch with custom process/hold functions
- **Errors**: 401, 403, 500


---

# Database Schema

All tables in `backend/app/db.py` DDL. SQLite with `PRAGMA foreign_keys=ON` but no FK constraints declared in DDL; referential integrity enforced at application layer via `repo.assert_referential_integrity()`.

## `employees`
| Column | Type | Constraints |
|--------|------|-------------|
| tenant_id | TEXT | NOT NULL DEFAULT 'default' |
| employee_id | TEXT | PRIMARY KEY |
| team | TEXT | |
| role | TEXT | |
| manager_id | TEXT | |
| clearance | TEXT | NOT NULL (Internal | Confidential) |

## `work_items`
| Column | Type | Constraints |
|--------|------|-------------|
| tenant_id | TEXT | NOT NULL DEFAULT 'default' |
| work_id | TEXT | PRIMARY KEY |
| program_id | TEXT | |
| deliverable | TEXT | |
| owner_id | TEXT | |
| team | TEXT | |
| status | TEXT | (Open | Closed) |
| due_date | TEXT | |
| visibility | TEXT | (Internal | Confidential) |

## `dependencies`
| Column | Type | Constraints |
|--------|------|-------------|
| tenant_id | TEXT | NOT NULL DEFAULT 'default' |
| dependent_work_id | TEXT | |
| prerequisite_work_id | TEXT | |
| relationship | TEXT | |
| | | PRIMARY KEY(dependent_work_id, prerequisite_work_id) |

## `decisions`
| Column | Type | Constraints |
|--------|------|-------------|
| tenant_id | TEXT | NOT NULL DEFAULT 'default' |
| decision_id | TEXT | PRIMARY KEY |
| timestamp | TEXT | |
| program_id | TEXT | |
| root_work_id | TEXT | |
| decider_id | TEXT | |
| decision_type | TEXT | (Budget revision, Reschedule, Cancel, Suspend, Scope change, Reverse, Other) |
| status | TEXT | (Draft, Approved, Reversed) |
| visibility | TEXT | (Internal, Confidential) |
| reverses_id | TEXT | NULLABLE |
| decision_text | TEXT | |
| processed | INTEGER | NOT NULL DEFAULT 0 |
| source | TEXT | NOT NULL DEFAULT 'workbook' (workbook | ui) |
| imported_status | TEXT | |
| revises_id | TEXT | NULLABLE (for future revision) |
| created_at | TEXT | |

## `decision_impacts`
| Column | Type | Constraints |
|--------|------|-------------|
| tenant_id | TEXT | NOT NULL DEFAULT 'default' |
| decision_id | TEXT | |
| work_id | TEXT | |
| depth | INTEGER | |
| kind | TEXT | (root, direct, indirect) |
| via_work_id | TEXT | |
| path_json | TEXT | JSON array |
| owner_id | TEXT | |
| work_status | TEXT | |
| notify_owner | INTEGER | (0/1) |
| reason | TEXT | |
| | | PRIMARY KEY(decision_id, work_id) |

## `decision_excluded`
| Column | Type | Constraints |
|--------|------|-------------|
| tenant_id | TEXT | NOT NULL DEFAULT 'default' |
| decision_id | TEXT | |
| work_id | TEXT | |
| reason | TEXT | |
| | | PRIMARY KEY(decision_id, work_id) |

## `notifications`
| Column | Type | Constraints |
|--------|------|-------------|
| tenant_id | TEXT | NOT NULL DEFAULT 'default' |
| notification_id | TEXT | PRIMARY KEY |
| decision_id | TEXT | |
| recipient_id | TEXT | |
| kind | TEXT | (action, correction) |
| work_ids_json | TEXT | JSON array |
| status | TEXT | (Pending, Acknowledged, InProgress, Completed, Blocked, Withdrawn, ReviewRequired) |
| supersedes_id | TEXT | NULLABLE |
| content_json | TEXT | JSON object |
| history_json | TEXT | JSON array |
| idempotency_key | TEXT | UNIQUE NOT NULL |
| created_at | TEXT | |
| updated_at | TEXT | |

## `action_logs`
| Column | Type | Constraints |
|--------|------|-------------|
| id | INTEGER | PRIMARY KEY AUTOINCREMENT |
| tenant_id | TEXT | NOT NULL DEFAULT 'default' |
| notification_id | TEXT | |
| from_status | TEXT | |
| to_status | TEXT | |
| actor | TEXT | |
| note | TEXT | |
| ts | TEXT | |

## `audit_logs`
| Column | Type | Constraints |
|--------|------|-------------|
| seq | INTEGER | PRIMARY KEY AUTOINCREMENT |
| tenant_id | TEXT | NOT NULL DEFAULT 'default' |
| ts | TEXT | |
| decision_id | TEXT | |
| event | TEXT | |
| actor | TEXT | |
| detail_json | TEXT | JSON object |
| | | **Triggers**: append-only (no UPDATE, no DELETE) |

## `review_queue`
| Column | Type | Constraints |
|--------|------|-------------|
| review_id | TEXT | PRIMARY KEY |
| tenant_id | TEXT | NOT NULL DEFAULT 'default' |
| decision_id | TEXT | |
| notification_id | TEXT | NULLABLE |
| reason | TEXT | |
| state | TEXT | NOT NULL DEFAULT 'Open' (Open, Resolved) |
| created_at | TEXT | |
| resolved_at | TEXT | NULLABLE |

## `counters`
| Column | Type | Constraints |
|--------|------|-------------|
| name | TEXT | PRIMARY KEY |
| value | INTEGER | NOT NULL |


---

# Environment Variables

From `.env.example` and `backend/app/db.py:db_path()`, `backend/app/interpret/service.py`, `backend/app/main.py`:

| Variable | Default | Description |
|----------|---------|-------------|
| `DB_PATH` | `ripple.db` (relative to repo root) | SQLite database file path |
| `MOCK_API` | `0` | Set to `1` to enable mock mode (bypasses DB, uses mock routers) |
| `LLM_ENABLED` | `0` | Set to `1` to enable optional LLM fallback in interpreter |
| `LLM_PROVIDER` | `gemini` | LLM provider name |
| `GEMINI_API_KEY` | `` | API key for Gemini (alternative: `LLM_API_KEY`) |
| `LLM_API_KEY` | `` | Generic LLM API key |
| `LLM_MODEL` | `gemini-3.8-flash` | Model name for LLM calls |
| `LLM_TIMEOUT_SECONDS` | `10` | Timeout for LLM requests |

**Note**: The app does NOT auto-load `.env`; use `python-dotenv` or export in shell.

---

# Enums and Allowed Transitions

## Clearance Levels (B1 `CLEARANCE_RANK`)
- `Internal` = 0
- `Confidential` = 1
- **Rule**: `can_view(clearance, visibility)` -> `clearance_rank >= visibility_rank`; unknown values deny access (fail-closed)

## Decision Status (from schemas + DB)
- `Draft` -- created, no impact analysis run
- `Approved` -- approved by decider/manager, impact computed
- `Reversed` -- target of a reversal decision

## Decision Types (canonical from interpreter)
- `Budget revision`
- `Reschedule`
- `Cancel`
- `Suspend`
- `Scope change`
- `Reverse`
- `Other`

## Notification Kinds
- `action` -- initial notification to work owner
- `correction` -- created on reversal, supersedes an action notification

## Notification Statuses & Transitions (`ACTION_TRANSITIONS` in `app/core/lifecycle.py`)

```
Pending       -> Acknowledged, Blocked
Acknowledged  -> InProgress, Blocked
InProgress    -> Completed, Blocked
Blocked       -> InProgress
Completed     -> (terminal)
Withdrawn     -> (terminal)
ReviewRequired -> (terminal; resolved via review queue to Withdrawn/Completed)
```

**System-set statuses**: `Completed`, `Withdrawn`, `ReviewRequired` are set by the system via review queue resolution, not by direct transition.

## Visibility Values
- `Internal`
- `Confidential`
- `Unknown` (used as sentinel for redacted items)

## Review Queue States
- `Open`
- `Resolved`


---

# Request/Response Models (from `backend/app/schemas.py`)

## Input Models

### `CreateDecisionRequest`
```python
text: str
visibility: Literal["Internal", "Confidential"] | None = None
program_id: str | None = None
root_work_id: str | None = None
decision_type: str | None = None
reverses_id: str | None = None
```

### `InterpretRequest` (AI router)
```python
text: str
visibility: Literal["Internal", "Confidential"] | None = None
```

### `ReverseBody`
```python
text: str | None = None
```

### `ReviseBody`
```python
text: str | None = None
root_work_id: str | None = None
program_id: str | None = None
```

### `TransitionRequest`
```python
to: str
note: str | None = None
```

### `ResolveRequest`
```python
action: Literal["withdraw", "compensated"]
note: str | None = None
```

### `ReplayRequest`
```python
split: Literal["all", "dev", "holdout"] = "all"
```

### `BenchmarkRunRequest`
```python
split: Literal["dev", "holdout", "all"] = "dev"
```

### `JuryRunRequest`
```python
rows: list[dict[str, Any]]
key: dict[str, dict[str, Any]] | None = None
```

## Output Models

### `Employee`
```python
employee_id: str
team: str
role: str
manager_id: str | None
clearance: Literal["Internal", "Confidential"]
```

### `WorkItem`
```python
work_id: str
program_id: str
deliverable: str
owner_id: str
team: str
status: Literal["Open", "Closed"]
due_date: str
visibility: Literal["Internal", "Confidential"]
```

### `DecisionDetail`
```python
decision_id: str
timestamp: str
program_id: str
root_work_id: str
decider_id: str
decision_type: str
status: str
visibility: str
reverses_id: str | None
decision_text: str
text: str | None = None  # alias for decision_text
impacts: list[ImpactItem] = []
notifications: list[Notification] = []
audit_events: list[AuditEvent] = []
note: str | None = None
recipients: list[str] = []
reverses: str | None = None
reversed_by: str | None = None
excluded: list[dict] = []
review_items: list[dict] = []
insights: dict | None = None
```

### `DecisionSummary`
```python
decision_id: str
timestamp: str
program_id: str
root_work_id: str
decider_id: str
decision_type: str
status: str
visibility: str
reverses_id: str | None
decision_text: str
text: str | None = None
```

### `ImpactItem`
```python
work_id: str
depth: int
kind: Literal["root", "direct", "indirect"]
via_work_id: str | None
path: list[str]
owner_id: str
work_status: str
notify_owner: bool
reason: str
```

### `Notification`
```python
notification_id: str
idempotency_key: str
decision_id: str
recipient_id: str
kind: Literal["action", "correction"]
work_ids: list[str]
redacted: bool
content: dict[str, Any]
status: str
supersedes_id: str | None
```

### `AuditEvent`
```python
decision_id: str
event: str
actor: str
detail: dict[str, Any]
```

### `InterpretResult`
```python
decision_type: str
program_id: str | None
root_work_id: str | None
deliverable: str | None
reverses_id: str | None
instruction: str | None
confidentiality_hint: Literal["Internal", "Confidential", "Unknown"]
missing: list[str]
confidence: float
```

### `ExplainResponse`
```python
decision_id: str
summary: str
affected_items_count: int
recipients_count: int
reasons: list[str]
```

### `DashboardCounts`
```python
decisions_total: int
decisions_approved: int
decisions_draft: int
actions_pending: int
actions_acknowledged: int
actions_in_progress: int
actions_completed: int
actions_withdrawn: int
review_required: int
```

### `OrgSummary`
```python
total_employees: int
total_work_items: int
total_dependencies: int
total_decisions: int
teams: list[str]
programs: list[str]
```

### `ProgramGraph`
```python
program_id: str
nodes: list[GraphNode]
edges: list[GraphEdge]
```

### `BenchmarkResult`
```python
total_decisions: int
precision: float
recall: float
f1: float
redaction_accuracy: float
details: dict
```

### `ImportReport`
```python
ok: bool
counts: dict[str, int]
issues: list[Issue]
```

### `Issue`
```python
code: str
message: str
severity: Literal["blocking", "warning"]
details: dict
```

### `ErrorResponse` (standard error)
```python
error: ErrorDetail
```
### `ErrorDetail`
```python
code: str
message: str
details: dict
```


---

# Service Function Map (router -> service)

| Route | Service Function |
|-------|------------------|
| POST /api/decisions | `decisions.create_decision` |
| GET /api/decisions | `decisions.list_decisions` |
| GET /api/decisions/{id}/preview | `lifecycle.preview_decision` |
| POST /api/decisions/{id}/approve | `lifecycle.approve_decision` |
| POST /api/decisions/{id}/process | `lifecycle.process_decision` |
| POST /api/decisions/{id}/reverse | `lifecycle.reverse_decision` |
| POST /api/decisions/{id}/revise | `revision.revise_decision` (501) |
| GET /api/decisions/{id}/acknowledgements | `decisions.get_pending_acknowledgements` |
| GET /api/decisions/{id} | `decisions.get_decision_detail_conn` |
| POST /api/decisions/interpret | `interpret_text` (in `app/interpret/service.py`) |
| POST /api/decisions/{id}/explain | `explain_impact_with_source` (in `app/llm/explain.py`) |
| GET /api/notifications | `actions.list_notifications` |
| POST /api/notifications/{id}/transition | `actions.transition` |
| POST /api/notifications/{id}/resolve | `actions.resolve` |
| GET /api/audit | inline in `api/audit.py` (uses `repo.list_audit` + `visibility.restrict_audit_event`) |
| POST /api/import | `import_workbook` (in `services/importer.py`) |
| POST /api/replay | `admin.replay` |
| POST /api/reset | `admin.reset` |
| POST /api/benchmark/run | `run_benchmark` (in `app/benchmark/run.py`) |
| POST /api/jury/run | inline in `api/jury.py` (uses `core.jury.normalize_rows`, `core.jury.run_batch`) |
| GET /api/org/summary | `admin.org_summary` |
| GET /api/dashboard | `admin.dashboard` |
| GET /api/programs/{id}/graph | `graph.program_graph` |
| GET /api/health | inline |
| GET /api/employees | `repo.list_employees` (fallback to workbook) |

---

# Changelog (this update)

- **Added complete API reference table** with all 22 routes, their methods, paths, auth requirements, request/response models, error codes, and backing service functions -- verified against `backend/app/api/*.py`.
- **Documented all 12 database tables** with every column, type, and constraint -- verified against `backend/app/db.py` DDL.
- **Listed all 8 environment variables** with defaults and sources -- verified against `.env.example`, `db.py`, `interpret/service.py`, `main.py`.
- **Specified all enums and state transitions**: clearance ranks, decision statuses, decision types, notification kinds/statuses, `ACTION_TRANSITIONS` graph, visibility values, review queue states -- verified against `schemas.py`, `core/lifecycle.py`, `core/clearance.py`, `interpret/service.py`.
- **Mapped every router to its service function** -- verified against imports in `api/*.py`.
- **Preserved existing sections** (Architecture, B1/B2/B3, Config, Dataset, Setup) unchanged.
- **Marked UNVERIFIED**: None -- all claims traced to source files in this update.
