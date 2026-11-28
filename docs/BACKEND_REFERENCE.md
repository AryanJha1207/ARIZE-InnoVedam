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
