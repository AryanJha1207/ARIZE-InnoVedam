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
- [x] **P3 — SQLite persistence, repository layer, POST /api/import, DB-backed auth**
  - `backend/app/db.py`: schema DDL (10 tables, triggers, indexes, counters), WAL mode, `connect()`, `tx()`, `reset_derived()`
  - `backend/app/repo.py`: thin SQL helpers for org, decisions, impacts, notifications, audit logs, counters, reviews
  - `backend/app/services/importer.py`: `import_workbook(conn, file_bytes)` with pre-import validation (422 `import_blocked`) and atomic reset/import
  - `backend/app/services/orgcache.py`: `get_org(conn)` constructs B1 `Org` from DB rows (Option (a)); cache invalidated on import/reset
  - `backend/app/api/admin.py`: `POST /api/import` endpoint accepting optional file upload
  - `backend/app/api/org.py`: `GET /api/employees` DB-backed with workbook fallback
  - `backend/app/main.py`: auto-seeds database on startup if empty; wires `X-User` directory to DB
  - `backend/tests/conftest.py`: session template and function-scoped isolated DBs for testing
  - 55 tests green (13 engine + 7 skeleton + 26 contract + 9 DB/repo tests)
- [x] **P4 — Restricted-view layer (`visibility.py`) + create/list/detail decisions**
  - `backend/app/services/visibility.py`: ONLY place deciding redaction. `rank`, `can_view`, `restrict_summary`, `restrict_decision`, `restrict_detail`, `visible_notifications`, `restrict_audit_event`, `restrict_graph`.
  - `backend/app/services/decisions.py`: `create_decision` (201 Draft with clarification check & structured overrides), `list_decisions` (ordered & filtered), `get_decision_detail` (frozen B3 signature), `build_detail`.
  - `backend/app/api/decisions.py`: `POST /api/decisions` (201), `GET /api/decisions`, `GET /api/decisions/{id}`.
  - Leak tests: verified that zero confidential strings/secrets leak to Internal clearance viewers (`test_no_leak_internal_viewer`).
  - 65 tests green (13 engine + 7 skeleton + 26 contract + 9 DB + 10 visibility & decisions tests)
- [x] **P5 — Approve / process / preview pipeline (R1–R4)**
  - `backend/app/services/pipeline.py`: BFS reachability (`discover_impact`), recipient selector (`select_recipients`), content builder (`build_content`), and atomic pipeline runner (`run_impact_pipeline`).
  - `backend/app/services/lifecycle.py`: `approve_decision` (authorizes decider or decider manager, 403 otherwise, idempotent on double approve), `process_decision` (409 on Draft, runs pipeline), `preview_decision` (read-only preview with zero DB writes/audits).
  - `backend/app/services/messaging.py`: `finalize_message` with confidential facts guard (falls back to deterministic text if polished message leaks secrets).
  - `backend/app/services/reversal.py`: stub raising 501 for prompt 6.
  - `backend/app/api/decisions.py`: mounted endpoints `POST /{id}/approve`, `POST /{id}/process`, `GET /{id}/preview`.
  - Parity verified: exact match with B1 reference engine on affected items, recipients, and redactions.
  - 76 tests (75 passed, 1 xpassed).
- [x] **P6 — Reversals (R5), action transitions, resolve, notifications & audit endpoints**
  - `backend/app/services/reversal.py`: `apply_reversal(conn, reversal_decision, actor)` using stored scope (never recomputes impact), reconciles target notifications (Pending -> Withdrawn, others -> ReviewRequired + review item), creates correction notifications for all original recipients with reversal's own visibility.
  - `backend/app/services/lifecycle.py`: `reverse_decision` with authorization checks (decider or decider manager), idempotent on replay, creates Approved `Reverse` decision and applies reversal.
  - `backend/app/services/actions.py`: `transition` (recipient only, invalid transition 409 with allowed transitions, Blocked review item creation & unblock resolution), `resolve` (decider/manager only, withdraw -> Withdrawn, compensated -> Completed), `list_notifications` (mine vs all with visibility filtering).
  - `backend/app/api/notifications.py`: `GET /api/notifications`, `POST /{id}/transition`, `POST /{id}/resolve`.
  - `backend/app/api/audit.py`: `GET /api/audit` with limit and clearance-based event redaction.
  - `backend/app/api/decisions.py`: `POST /{id}/reverse`.
  - 88 tests green across entire test suite.
- [x] **P7 — Replay, reset, org summary, dashboard, graph, benchmark route**
  - `backend/app/services/admin.py`: `replay` (order by timestamp, decision_id, actor 'system', counts processed=54, held=6), `reset` (removes UI decisions, resets workbook decisions to processed=0, wipes derived state), `dashboard` (matches fixture: decisions_approved=54, decisions_draft=6, actions_pending=202, actions_withdrawn=19, review_required=0), `org_summary` (30 employees, 120 work items, 132 dependencies, 60 decisions, 10 teams, 12 programs).
  - `backend/app/services/graph.py`: `program_graph` (prerequisite -> dependent directed edges, 404 for missing program, visibility redaction of nodes).
  - `backend/app/api/admin.py`: `POST /api/replay`, `POST /api/reset`, `POST /api/benchmark/run` (lazy import of `app.benchmark.run`, 501 envelope if not implemented).
  - `backend/app/api/org.py`: `GET /api/org/summary`, `GET /api/dashboard`, `GET /api/programs/{id}/graph`.
  - 98 tests green across entire test suite.
- [x] **P8 — Golden tests, leak sweep, jury-style flow, concurrency, shape parity (bug-fix pass)**
  - `backend/tests/helpers_api.py`: `engine_baseline()` utility executing reference RippleEngine over all 60 decisions and providing headline numbers, per-decision details, and audit counters.
  - `backend/tests/test_api_golden.py`: golden headline numbers (54 approved / 6 draft held, 202 actions [183 Pending + 19 Withdrawn], 28 redacted actions, 19 corrections [5 redacted], 33 total redacted notifications, 360 audits matching engine breakdown); per-decision parity across all 54 approved decisions; reversal parity (6 reversals, 19 Withdrawn matching supersedes_id); P008 story structural parity.
  - `backend/tests/test_api_leaks.py`: exhaustive leak sweep (21 Internal clearance employees × 29 Confidential decisions) covering `/api/decisions`, `/api/decisions/{id}`, `/api/programs/{p}/graph`, `/api/audit`, and `/api/notifications`; positive controls verified.
  - `backend/tests/test_api_hardening.py`: draft zero notifications, idempotency of approve/process/reverse, 8-thread concurrent double-approve and transitions, HTTP error codes and envelopes (401, 403, 404, 409 conflict & invalid_transition, 422), shape parity with contract models, audit immutability triggers, jury-style sequential flow over dev split decisions.
  - Bug fixes: mapped `status="Approved"` for `Reversed` decisions in `orgcache.get_org()` to satisfy `Decision` schema validation; normalized Pydantic attribute access in test helpers.
  - 110 tests green across entire test suite.
- [x] **P9 — Review queue, B3 seams, smoke script, revision stub**
- [x] **P10 — Demo hardening, docs, debt audit, freeze checklist**

## Log

### P1 — 2026-11-28
P1 done: skeleton; auth via `services/auth.set_directory`; routers auto-mounted with auth.
Built: `schemas.py`, `core/ingest.py`, `engine.py`, `split.py`, `test_engine.py`.
20 tests pass. Server starts and serves health + 30 employees.

### P2 — 2026-11-28
P2 done: Mock mode live with `MOCK_API=1`.
Built: `services/mock.py`, `tools/make_fixtures.py`, `contracts/fixtures/*.json` (23 files), `contracts/API_CONTRACT.md`, `Makefile`, `tests/test_api_contract.py`.
46 tests pass. Mock mode returns all fixtures with status 200/201/401/403/409.

### P3 — 2026-11-28
P3 done: SQLite schema, repository layer, `POST /api/import`, DB-backed auth.
Built: `db.py`, `repo.py`, `services/importer.py`, `tests/test_api_db.py`, `tests/conftest.py`.
Org build choice: Option (a) — directly reconstructed from DB rows in `orgcache.get_org`.
55 tests pass. Verified 54 Approved / 6 Draft decisions, audit count 0, append-only triggers, idempotency UNIQUE constraints.

### P4 — 2026-11-28
P4 done: Restricted-view layer (`visibility.py`) and decisions endpoints (`create_decision`, `list_decisions`, `get_decision_detail`).
Built: `services/visibility.py`, updated `services/decisions.py` and `api/decisions.py`, `tests/test_api_visibility.py`, `tests/test_api_decisions.py`.
65 tests pass. Confidentiality guarantees verified across summary, detail, audit events, and notifications.

### P5 — 2026-11-28
P5 done: Approve/process/preview pipeline (R1–R4).
Built: `services/pipeline.py`, `services/lifecycle.py`, `services/messaging.py`, `services/reversal.py` stub, `tests/test_api_lifecycle.py`.
75 passed, 1 xpassed. Verified idempotent approval, authorization guards (403 for unauthorized approver), closed root pass-through handling, and exact parity with B1 engine.

### P6 — 2026-11-28
P6 done: Reversals (R5), action transitions, resolve, notifications & audit endpoints.
Built: `services/reversal.py`, `services/actions.py`, `api/notifications.py`, `api/audit.py`, updated `services/lifecycle.py`, `api/decisions.py`, `tests/test_api_reversal.py`, `tests/test_api_actions.py`.
88 tests pass. P008 story matches fixtures, reversal uses stored scope, correction notifications carry reversal decision ID, transitions enforced, audit events redacted.

### P7 — 2026-11-28
P7 done: Replay, reset, org summary, dashboard, program graph, benchmark route.
Built: `services/admin.py`, `services/graph.py`, updated `api/admin.py`, `api/org.py`, `tests/test_api_admin.py`.
98 tests pass. Replay (all) produces processed=54, held_drafts=6; dashboard and org_summary equal fixtures exactly. Graph edges directed prerequisite -> dependent with clearance redaction. Benchmark route 501 fallback verified.

### P8 — 2026-11-28
P8 done: Golden tests, leak sweep, jury-style flow, concurrency, shape parity.
Built: `tests/helpers_api.py`, `tests/test_api_golden.py`, `tests/test_api_leaks.py`, `tests/test_api_hardening.py`, fixed `services/orgcache.py` decision status mapping for reversed decisions.
110 tests pass (0 failures). Replay parity with reference engine verified across all headline figures and per-decision scopes. Exhaustive leak sweep verified against 21 Internal employees × 29 Confidential decisions. Concurrency and shape parity validated.

### P9 — 2026-11-28
P9 done: Review queue, B3 seams verification, smoke script, revision stub (501).
Built: `services/review.py` (open/resolve/list/build_review_items), `services/revision.py` (501 stub — `plan_revision` missing from core/), `scripts/smoke.sh` (end-to-end curl smoke test), `docs/CONTRACT_PROPOSAL_revises_id.md` (option analysis and proposed schema changes for `revises_id`), `tests/test_api_review.py`.
Modified: `services/decisions.py` (build_detail now populates `review_items` from review queue for decider/manager viewers), `api/decisions.py` (added `POST /{id}/revise` route), `Makefile` (added `smoke` target).
B3 seams: `api/ai.py` NOT YET LANDED — no `/explain` or `/interpret` endpoints to verify. `get_decision_detail(decision_id, viewer_id)` frozen signature works correctly. When B3 lands, auto-discovery will mount the router.
LLM gate: `messaging.finalize_message` already imports `app.llm.polish` lazily only when `LLM_ENABLED=1`; verified with sentinel monkeypatch test.
Revision Part C: SKIPPED — `plan_revision` function not found in `core/`. Route returns 501. Contract proposal written to `docs/CONTRACT_PROPOSAL_revises_id.md` for B1/F1 review.
116 tests (114 passed, 2 skipped, 0 failures).

### P10 — 2026-11-28
P10 done: Docs, run commands, debt audit, freeze checklist, demo runbook.
Built: `docs/ARCHITECTURE.md`, `docs/ASSUMPTIONS.md`, `docs/DEMO_RUNBOOK.md`, `docs/FREEZE_CHECKLIST.md`, `.github/PULL_REQUEST_TEMPLATE.md`.
Modified: `README.md` (added Quick Start Run Guide block), `Makefile` (setup, dev, mock, test, smoke, import-replay, clean targets), `backend/app/db.py` (added indexes on `review_queue(decision_id)` and `decisions(reverses_id)`), `backend/app/services/admin.py` (replaced `print` with standard logging).
Debt audit: zero TODO/FIXME/XXX remaining in B2 files; `print` eliminated in favor of standard logging; DB indexes optimized.
Verification: all 114 tests passing (2 skipped), leak sweep verified across 21×29 combinations, golden numbers reproduced.

---

## Known Debt
1. **Pandas deprecation:** `core/ingest.py` uses `ExcelFile.parse("...")` which throws deprecation warnings on pandas 3.1+ (`pd.read_excel` preferred). Owned by B1.
2. **Revision 501 stub:** `POST /api/decisions/{id}/revise` returns 501 `not_implemented` because B1 has not yet implemented `plan_revision` in `core/`.
3. **B3 seams:** `api/ai.py` (explain & interpret endpoints) has not yet landed in the repository. Once landed, FastAPI auto-discovery will mount it automatically.

---

## Open Notes for Teammates
- **For B1:** When ready to implement decision revisions, provide `plan_revision(org: Org, original: dict, new_root: str) -> RevisionPlan` in `core/`. Review `docs/CONTRACT_PROPOSAL_revises_id.md` for the proposed schema additions.
- **For B3:** `services/decisions.get_decision_detail(decision_id, viewer_id)` is ready and tested with the exact signature specified. When mounting `api/ai.py`, expose standard FastAPI `router` so auto-discovery hooks it up with `X-User` authentication.
- **For F1:** Mock mode `MOCK_API=1` serves all 22 contract endpoints directly from `contracts/fixtures/*.json`. Real API endpoints match fixture shapes exactly.
- **For F2:** Use `X-User: <employee_id>` header for user impersonation in the UI Action Centre. `GET /api/employees` returns all 30 employees with clearance levels.

