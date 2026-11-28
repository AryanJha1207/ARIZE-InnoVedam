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

#### Lifecycle & Pipeline (`services/lifecycle.py`, `services/pipeline.py`, `services/messaging.py`) *(P5)*
- **[`backend/app/services/lifecycle.py`](file:///backend/app/services/lifecycle.py)**
  - *Handles:* Approval gate, processing of approved decisions, and read-only previews.
  - *Functions:*
    - `approve_decision(conn, decision_id, viewer)`: Authorizes only decider or decider's manager (raises 403 otherwise). Idempotent on double approve. Runs `pipeline.run_impact_pipeline` in transaction; routes `Reverse` decisions to `reversal.apply_reversal`.
    - `process_decision(conn, decision_id, viewer)`: For Approved unprocessed workbook decisions. Rejects Drafts with 409 conflict; idempotent if already processed.
    - `preview_decision(conn, decision_id, viewer)`: Read-only preview (zero DB writes, zero audit logs); computes impact and recipients; notes `"Preview only: nothing was sent."`; passes through `visibility.restrict_detail`.
- **[`backend/app/services/pipeline.py`](file:///backend/app/services/pipeline.py)**
  - *Handles:* Deterministic execution of R1–R4 within an open transaction.
  - *Functions:*
    - `discover_impact(org, root_work_id)`: BFS graph traversal starting from root (depth 0). Returns `(impact_items, excluded_items)`.
    - `select_recipients(org, impact_items)`: Distinct owners of Open items.
    - `build_content(org, decision, recipient_id, work_ids, redacted)`: Builds recipient-tailored payload with safe context if redacted.
    - `run_impact_pipeline(conn, decision, actor)`: Coordinates impact discovery, impact persistence, recipient notifications (with SHA-256 idempotency key check), and audit event generation (`impact_computed`, `notification_created`).
- **[`backend/app/services/messaging.py`](file:///backend/app/services/messaging.py)**
  - *Handles:* Notification message rendering with confidentiality guard. If `LLM_ENABLED=1` and polished text leaks secret tokens, automatically falls back to deterministic safe text.
- **[`backend/app/services/reversal.py`](file:///backend/app/services/reversal.py)** *(P6)*
  - *Handles:* Reversal execution (R5).
  - *Functions:*
    - `apply_reversal(conn, reversal_decision, actor)`: Reuses stored scope (`repo.load_impact`); reconciles target decision notifications (`Pending` -> `Withdrawn`, active -> `ReviewRequired` + review item); generates correction notifications for all original recipients redacted by reversal's own visibility; sets target decision status to `Reversed`. Idempotent on replay.
- **[`backend/app/services/actions.py`](file:///backend/app/services/actions.py)** *(P6)*
  - *Handles:* Action status transitions, review queue resolution, and notification queries.
  - *Functions:*
    - `can_transition(current, target)`: Verifies allowed transitions according to `ACTION_TRANSITIONS`.
    - `transition(conn, notification_id, viewer, to_status, note)`: Only recipient can transition (403 otherwise); returns 409 conflict with allowed list if invalid; opens review item if `Blocked`, resolves review item if `Blocked -> InProgress`.
    - `resolve(conn, notification_id, viewer, action, note)`: Decider or manager only; resolves `ReviewRequired` notifications (`withdraw` -> `Withdrawn`, `compensated` -> `Completed`).
    - `list_notifications(conn, viewer, mine, decision_id, status)`: `mine=True` returns viewer's own notifications; `mine=False` passes through `visibility.visible_notifications`.
- **[`backend/app/services/review.py`](file:///backend/app/services/review.py)** *(P9)*
  - *Handles:* Review queue service: open, resolve, list, and build detail review items.
  - *Functions:*
    - `open_review(conn, decision_id, notification_id, reason)`: Creates a new review_queue row with auto-generated `R%04d` id.
    - `resolve_review(conn, review_id)`: Marks a single review item as Resolved.
    - `list_reviews(conn, decision_id, state)`: Lists review_queue rows filtered by decision_id and/or state.
    - `build_review_items(conn, decision_id, viewer, org, decision_row)`: Returns review items list for `DecisionDetail`; visible only to decider/manager with clearance; everyone else sees `[]`.
- **[`backend/app/services/revision.py`](file:///backend/app/services/revision.py)** *(P9)*
  - *Handles:* Revision endpoint stub — returns 501 until B1 provides `plan_revision`.
  - *Functions:*
    - `revise_decision(conn, decision_id, viewer, req)`: Raises `ApiError(501)` with note about missing `plan_revision`.

#### Restricted-View Layer (`backend/app/services/visibility.py`) *(P4)*
- **[`backend/app/services/visibility.py`](file:///backend/app/services/visibility.py)**
  - *Handles:* **The ONLY module deciding redaction across the system.**
  - *Functions:*
    - `rank(clearance)`: Internal=0, Confidential=1.
    - `can_view(viewer, visibility)`: `rank(viewer.clearance) >= rank(visibility)`.
    - `restrict_summary(summary, viewer)`: If not cleared, sets `text="Confidential decision"`, `decision_type="Other"`, `decider_id="REDACTED"`, `root_work_id="REDACTED"`.
    - `restrict_decision(decision, viewer)`: Redacts core Decision schema similarly.
    - `restrict_detail(detail, viewer, org)`: Redacts details for uncleared viewers: strips non-owned impacts (path becomes `[work_id]`, via becomes `None`), hides other people's notifications, empties `excluded` and `review_items`, sets `recipients=[viewer.id]` if viewer owns items, sets restricted note.
    - `visible_notifications(notifs, decision, viewer, org)`: Recipients see only own notifications. Decider and decider's manager see all notifications **only if cleared**.
    - `restrict_audit_event(ev, decision_visibility, viewer)`: Sets `detail={"redacted": True}` if uncleared.
    - `restrict_graph(graph, viewer)`: Replaces uncleared node deliverables with `[Restricted]`.

#### Admin & Graph Services (`backend/app/services/admin.py`, `backend/app/services/graph.py`) *(P7)*
- **[`backend/app/services/admin.py`](file:///backend/app/services/admin.py)**
  - *Handles:* Workbook replay, DB reset, dashboard metrics, and org summary.
  - *Functions:*
    - `split_ids(split)`: Reads `data/split.json` for dev/holdout/all.
    - `replay(conn, split, actor)`: Processes workbook decisions in `(timestamp, decision_id)` order as system actor; audits `held_no_action` for drafts. Idempotent on replay.
    - `reset(conn)`: Wipes derived tables; deletes UI decisions; restores workbook decisions to `imported_status` and `processed=0`.
    - `dashboard(conn)`: Computes `DashboardCounts` matching `contracts/fixtures/dashboard.json`.
    - `org_summary(conn)`: Computes `OrgSummary` matching `contracts/fixtures/org_summary.json`.
- **[`backend/app/services/graph.py`](file:///backend/app/services/graph.py)**
  - *Handles:* Program dependency graph construction.
  - *Functions:*
    - `program_graph(conn, program_id, viewer)`: Builds `ProgramGraph` with nodes and directed edges flowing `prerequisite -> dependent` (`GraphEdge(source=prereq, target=dependent)`). Applies `visibility.restrict_graph`.

#### Decisions Service (`backend/app/services/decisions.py`) *(P4)*
- **[`backend/app/services/decisions.py`](file:///backend/app/services/decisions.py)**
  - *Handles:* High-level decision lifecycle and viewing logic.
  - *Functions:*
    - `create_decision(conn, viewer, req: CreateDecisionRequest)`: Creates Draft decisions without running impact analysis. Calls interpreter (with fallback regex parser); merges structured overrides; validates root work item belongs to program; validates target decision if `reverses_id`; saves Draft in transaction with audit events; returns `DecisionDetail`.
    - `list_decisions(conn, viewer, status, program_id)`: Fetches decisions from DB ordered by timestamp, maps to `DecisionSummary`, and pipes through `visibility.restrict_summary`.
    - `get_decision_detail(decision_id, viewer_id)`: Frozen B3 signature. Opens connection, retrieves viewer, calls `get_decision_detail_conn`. Raises 404 if missing.
    - `build_detail(conn, row, viewer)`: Reconstructs stored impacts, notifications, audit events, reverses links, and draft note, then pipes through `visibility.restrict_detail`.

#### Database & Persistence (`backend/app/db.py`, `backend/app/repo.py`) *(P3)*
- **[`backend/app/db.py`](file:///backend/app/db.py)**
  - *Handles:* SQLite setup with WAL mode, foreign keys, 30s busy timeout, and raw transaction management (`isolation_level=None`).
  - *Key functions:* `connect(path=None)`, `tx(conn)` context manager (BEGIN IMMEDIATE / COMMIT / ROLLBACK), `get_db()` FastAPI dependency, `init_db(conn)`, `reset_derived(conn)`.
  - *Schema (10 tables + counters):* `employees`, `work_items`, `dependencies`, `decisions`, `decision_impacts`, `decision_excluded`, `notifications`, `action_logs`, `audit_logs`, `review_queue`, `counters`. Triggers prevent UPDATE/DELETE on `audit_logs`.
- **[`backend/app/repo.py`](file:///backend/app/repo.py)**
  - *Handles:* Thin SQL helpers returning dicts/Pydantic models. No business logic, no ORM.
  - *Key functions:* `load_org_rows`, `get_employee`, `list_employees`, `list_work_items`, `list_dependencies`, `insert_decision`, `get_decision`, `list_decisions`, `update_decision`, `next_id`, `append_audit`, `list_audit`, `save_impact`, `load_impact`, `insert_notification` (with idempotency check), `notification_exists`, `get_notification`, `list_notifications`, `update_notification`, `insert_action_log`, `insert_review`, `list_reviews`, `now_iso()`.

#### Core & Ingest (`backend/app/core/`)
- **[`backend/app/core/ingest.py`](file:///backend/app/core/ingest.py)**
  - *Handles:* Loading Excel workbook (`data/PS02_Ripple_Effect.xlsx`) via pandas/openpyxl, parsing 5 sheets into Pydantic models, building graph index (`prerequisite -> [dependents]`), referential integrity checks (`validate_org`).
- **[`backend/app/core/__init__.py`](file:///backend/app/core/__init__.py)**: Re-exports `Org`.

#### Engine & Logic (`backend/app/`)
- **[`backend/app/schemas.py`](file:///backend/app/schemas.py)**
  - *Handles:* Frozen Pydantic v2 data models with `extra="forbid"`.
  - *Models:* `Employee`, `WorkItem`, `Dependency`, `Decision`, `Rule`, `ImpactItem`, `Notification`, `AuditEvent`, `DecisionDetail`, `DecisionSummary`, `CreateDecisionRequest`, `Issue`, `ImportReport`, `OrgSummary`, `DashboardCounts`, `GraphNode`, `GraphEdge`, `ProgramGraph`, `InterpretResult`, `ExplainResponse`, `BenchmarkResult`, `ErrorDetail`, `ErrorResponse`.
- **[`backend/app/engine.py`](file:///backend/app/engine.py)**: Deterministic rule engine (`RippleEngine`). Implements BFS reachability (R2), recipient filtering (R3), clearance comparison (R4), reversal reconciliation (R5), and audit logging.
- **[`backend/app/split.py`](file:///backend/app/split.py)**: 80/20 train/holdout split (48 dev / 12 holdout).

#### Services Layer (`backend/app/services/`)
- **[`backend/app/services/importer.py`](file:///backend/app/services/importer.py)**: Validates workbook (`validate_org`); raises 422 `import_blocked` on validation error. Wipes derived state and loads org + 60 decisions (`processed=0`, `imported_status=status`) atomically in one transaction. Invalidates Org cache.
- **[`backend/app/services/orgcache.py`](file:///backend/app/services/orgcache.py)**: Cached `Org` instances built from DB rows (Option (a)). Cache key `(db_path, import_counter)` invalidated on import or reset via `invalidate()`. Contains fallback `workbook_employees()` for mock mode.
- **[`backend/app/services/mock.py`](file:///backend/app/services/mock.py)**: Mock API router serving all endpoints in `contracts/API_CONTRACT.md` from `contracts/fixtures/*.json`.
- **[`backend/app/services/auth.py`](file:///backend/app/services/auth.py)**: Swappable employee directory (`set_directory(fn)`). Provides FastAPI dependency `require_user(X-User)` verifying known employees and raising 401 `ApiError`. Connected to DB by `main.py`.
- **[`backend/app/services/errors.py`](file:///backend/app/services/errors.py)**: `ApiError` exception and standard JSON envelope `error_body(code, message, details)`.

#### API Routers (`backend/app/api/`)
Auto-discovered by `app/main.py`. Any file exposing `router` is mounted with `X-User` auth; `public_router` is mounted without auth.
- **[`backend/app/api/decisions.py`](file:///backend/app/api/decisions.py)** *(P4, P5, P6)*:
  - `POST /api/decisions` (201, accepts `CreateDecisionRequest`, creates Draft)
  - `GET /api/decisions` (lists decisions with status/program filtering, visibility redacted)
  - `GET /api/decisions/{id}/preview` (read-only preview of impact and recipients)
  - `POST /api/decisions/{id}/approve` (approves draft and triggers pipeline)
  - `POST /api/decisions/{id}/process` (processes approved workbook decision)
  - `POST /api/decisions/{id}/reverse` (creates Approved Reverse decision and applies reversal; idempotent)
  - `POST /api/decisions/{id}/revise` (501 stub — revision endpoint awaiting B1's `plan_revision`)
  - `GET /api/decisions/{id}` (returns visibility redacted `DecisionDetail` with populated `review_items`)
- **[`backend/app/api/admin.py`](file:///backend/app/api/admin.py)** *(P3, P7)*:
  - `POST /api/import` (reseed DB from Excel)
  - `POST /api/replay` (replays workbook decisions by split: all, dev, holdout)
  - `POST /api/reset` (wipes derived state and UI decisions; resets workbook decisions)
  - `POST /api/benchmark/run` (runs evaluation benchmark; returns 501 if not yet implemented)
- **[`backend/app/api/org.py`](file:///backend/app/api/org.py)** *(P1, P7)*:
  - `GET /api/health` (public)
  - `GET /api/employees` (public, reads DB via `repo.list_employees` with workbook fallback)
  - `GET /api/org/summary` (total employees, work items, dependencies, decisions, teams, programs)
  - `GET /api/dashboard` (decision and action aggregate counts)
  - `GET /api/programs/{id}/graph` (dependency DAG with nodes and edges flowing prerequisite -> dependent)
- **[`backend/app/api/notifications.py`](file:///backend/app/api/notifications.py)** *(P6)*:
  - `GET /api/notifications` (lists notifications, `mine: bool = True`, `decision_id`, `status`)
  - `POST /api/notifications/{id}/transition` (transitions action status)
  - `POST /api/notifications/{id}/resolve` (resolves `ReviewRequired` notifications)
- **[`backend/app/api/audit.py`](file:///backend/app/api/audit.py)** *(P6)*:
  - `GET /api/audit` (returns audit events ascending by seq; details redacted if viewer lacks clearance)
- *Note on `api/ai.py`:* Owned by B3 (LLM interpreter). Do NOT touch or overwrite. Not yet landed as of P9.

#### Scripts & Automation
- **[`scripts/smoke.sh`](file:///scripts/smoke.sh)** *(P9)*: End-to-end HTTP smoke test exercising health, employees, import, replay, org/summary, dashboard, decisions, detail, create, preview, approve, notifications, transition, audit, graph, and error cases (401/404). Runnable via `make smoke` against a live server.

#### Documentation & Governance (`docs/`, `.github/`) *(P10)*
- **[`docs/ARCHITECTURE.md`](file:///docs/ARCHITECTURE.md)**: System topology, layer responsibilities (api → services → repo → db), trust boundary (confidentiality & LLM isolation), state machines, stored-scope R5 rule, and audit immutability.
- **[`docs/ASSUMPTIONS.md`](file:///docs/ASSUMPTIONS.md)**: Resolution of all domain ambiguities (A1–A9) and design questions (Q1–Q6) cross-referenced with verifying automated test names.
- **[`docs/DEMO_RUNBOOK.md`](file:///docs/DEMO_RUNBOOK.md)**: 6-minute end-to-end benchmark-aligned demonstration runbook with dynamic query-driven decision and employee selection.
- **[`docs/FREEZE_CHECKLIST.md`](file:///docs/FREEZE_CHECKLIST.md)**: Pre-holdout freeze checklist covering branch sequence, test suite, leak sweep, configuration, and single-run holdout protocol.
- **[`docs/CONTRACT_PROPOSAL_revises_id.md`](file:///docs/CONTRACT_PROPOSAL_revises_id.md)**: Contract evolution proposal for `revises_id`.
- **[`docs/PROGRESS.md`](file:///docs/PROGRESS.md)**: Full implementation log (P1–P10 complete), known debt register, and open notes for teammates.
- **[`.github/PULL_REQUEST_TEMPLATE.md`](file:///.github/PULL_REQUEST_TEMPLATE.md)**: Pull request template with contract change checklist and confidentiality security verification.

#### Main Application (`backend/app/main.py`)
- **[`backend/app/main.py`](file:///backend/app/main.py)**: FastAPI factory `create_app()`, CORS for `http://localhost:5173`, exception handlers, and auto-discovery. Auto-initializes and seeds SQLite on startup if empty.

---

### 📁 Contracts & Fixtures (`contracts/`)
- **[`contracts/API_CONTRACT.md`](file:///contracts/API_CONTRACT.md)**: API specification for all 22 endpoints across P0/P1/P2/B3.
- **`contracts/fixtures/*.json`**: 23 canonical fixture files generated by [`tools/make_fixtures.py`](file:///tools/make_fixtures.py).

---

### 📁 `backend/tests/` (Test Suite)
- **[`backend/tests/helpers_api.py`](file:///backend/tests/helpers_api.py)** *(P8)*: Reference engine execution helper (`engine_baseline()`) providing expected golden numbers and per-decision maps.
- **[`backend/tests/test_api_golden.py`](file:///backend/tests/test_api_golden.py)** *(P8)*: 4 tests verifying headline golden numbers (54 approved / 6 draft, 202 actions, 28 redacted actions, 19 corrections [5 redacted], 33 total redacted, 360 audit events), per-decision parity across 54 decisions, reversal parity, and P008 story structural parity.
- **[`backend/tests/test_api_leaks.py`](file:///backend/tests/test_api_leaks.py)** *(P8)*: Exhaustive restricted-view sweep across 21 Internal employees × 29 Confidential decisions against `/api/decisions`, `/api/decisions/{id}`, `/api/programs/{p}/graph`, `/api/audit`, and `/api/notifications`.
- **[`backend/tests/test_api_hardening.py`](file:///backend/tests/test_api_hardening.py)** *(P8)*: 7 tests for concurrency (8 threads), idempotency of lifecycle endpoints, standard error envelopes, shape parity with contract models, audit immutability triggers, and jury-style sequential dev-split flow.
- **[`backend/tests/test_api_admin.py`](file:///backend/tests/test_api_admin.py)** *(P7)*: 10 tests for replay (all/dev/holdout), reset restoration, dashboard fixture parity, org summary fixture parity, program graph DAG, and benchmark route 501 fallback.
- **[`backend/tests/test_api_reversal.py`](file:///backend/tests/test_api_reversal.py)** *(P6)*: 5 tests for R5 reversals, stored scope parity, visibility redaction, `/reverse` UI endpoint flow, and replay idempotency.
- **[`backend/tests/test_api_actions.py`](file:///backend/tests/test_api_actions.py)** *(P6)*: 6 tests for action transitions, allowed state machine, non-recipient 403, blocked review items, review resolution, and audit redaction.
- **[`backend/tests/test_api_lifecycle.py`](file:///backend/tests/test_api_lifecycle.py)** *(P5)*: 11 tests verifying end-to-end draft approval, authorization (403 for non-decider/non-manager), double-approval idempotency, concurrency safety, closed item pass-through, preview isolation, message polish token guards, and parity with reference engine.
- **[`backend/tests/test_api_visibility.py`](file:///backend/tests/test_api_visibility.py)**: Unit tests for pure redaction functions, internal vs confidential viewers, and notification scoping.
- **[`backend/tests/test_api_decisions.py`](file:///backend/tests/test_api_decisions.py)**: Integration tests for decision listing, filtering, 401/404, draft creation, clarification flow, reversal target visibility, leak prevention, and `get_decision_detail` signature verification.
- **[`backend/tests/conftest.py`](file:///backend/tests/conftest.py)**: Session template and function-scoped isolated DBs for testing.
- **[`backend/tests/test_api_db.py`](file:///backend/tests/test_api_db.py)**: 9 tests for SQLite schema, append-only audit trigger, notification idempotency, atomic workbook import, corrupt workbook 422 rejection, and DB-backed auth.
- **[`backend/tests/test_api_contract.py`](file:///backend/tests/test_api_contract.py)**: 26 contract & fixture validation tests.
- **[`backend/tests/test_engine.py`](file:///backend/tests/test_engine.py)**: 13 unit tests covering R1–R5, idempotency, cycle safety, dangling references, and baseline metrics.
- **[`backend/tests/test_api_review.py`](file:///backend/tests/test_api_review.py)** *(P9)*: 6 tests for review queue visibility (decider-only, hidden from Internal viewers on Confidential decisions), blocked lifecycle (create on block, resolve on unblock), LLM disabled gate, revision 501 stub, review_items in DecisionDetail, and review_items redaction.
- **[`backend/tests/test_api_skeleton.py`](file:///backend/tests/test_api_skeleton.py)**: 7 integration tests for health, employee listing, X-User auth enforcement, error envelope formats, CORS preflight, and router discovery.
- **[`backend/pytest.ini`](file:///backend/pytest.ini)**: Pytest root config.

---

## 3. Standard Developer & AI Workflow Commands

```bash
# 1. Setup dependencies
make setup

# 2. Run all tests (114 pass, 2 skipped)
make test
# (or: cd backend && python -m pytest -q)

# 3. HTTP smoke test (requires live server on port 8000)
make smoke
# (or: BASE=http://localhost:8000 bash scripts/smoke.sh)

# 4. Run API in Mock Mode (frontend dev against contract fixtures)
make mock
# (or: cd backend && MOCK_API=1 uvicorn app.main:app --port 8000)

# 5. Run API with live SQLite Database
make dev
# (or: cd backend && uvicorn app.main:app --port 8000)

# 6. Import / reseed workbook & replay all decisions
make import-replay

# 7. Clean database files
make clean
```

## 4. Role Boundaries & Editing Rules
- **B2 (Integrator) edits:** `services/**`, `main.py`, `api/{org,decisions,notifications,audit,admin}.py`, `tests/test_api_*.py`, `docs/**`, `db.py`, `repo.py`, `contracts/**`, `tools/make_fixtures.py`, `scripts/**`.
- **Untouchable by B2:** `core/**`, `llm/**`, `interpret/**`, `api/ai.py` (B3), `frontend/**` (unless on frontend prompt), `data/PS02_Ripple_Effect.xlsx`.
- **Always keep sync:** After editing, ensure all existing tests pass and append progress to `docs/PROGRESS.md` and `context.md`.
