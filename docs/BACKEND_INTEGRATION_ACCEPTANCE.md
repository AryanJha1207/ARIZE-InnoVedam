# Backend Integration Acceptance

**Overall status: PARTIAL.** The backend integration, full test suite, development benchmark, and API/SQLite smoke checks pass. Acceptance remains partial because the specified audit target is 335 while both the B1 engine and persisted replay produce 389 events, and because the revision route remains intentionally unimplemented. The live Gemini provider and a socket-bound Uvicorn process were not tested. The holdout benchmark was not run.

Date: 2026-11-28
Branch: `integration/backend-b1-b2-b3`
HEAD: `070b864` (`main`, `origin/main`, and `origin/HEAD` are equal to HEAD)
Original stash: `stash@{0}: On main: pre-pull preserve local B1 work` (preserved)
Working tree: contains the previous B1/B2/B3 integration work and current acceptance fixes, not committed. No frontend, workbook, or `data/split.json` changes.

## 1. Architecture and integration flow

The application is a single FastAPI modular monolith. B1 provides deterministic, pure rules under `backend/app/core/` and an in-memory `RippleEngine`. B2 adapts DB-backed models to B1, then persists impact, notifications, lifecycle, and audit changes transactionally. B3 owns interpretation, optional provider calls, message polishing, explanation, the AI router, split selection, and a benchmark oracle independent of B1.

Decision flow: API request → B2 decision service → B3 interpretation/validation → Draft + audit. Approval/replay → B2 lifecycle and transaction → B1 impact, recipient, content, and reversal functions → B2 persistence. Decision reads pass the complete stored decision to B2 visibility checks before serialization. B3 explanations consume the already filtered detail.

| Area | Status | Evidence |
| --- | --- | --- |
| B1 rules and public interfaces | PASS | Core import boundary scan, B1 tests, B1/B2 parity tests, and complete test suite pass. `backend/app/core/` does not import FastAPI, SQLite, SQLAlchemy, NetworkX, or LLM/provider code. |
| B2 persistence, services, lifecycle | PASS with limitation | Full DB/API, transaction, concurrency, retry, audit, and lifecycle suite passes. No declared SQL foreign-key constraints; integrity is checked in application code and `PRAGMA foreign_key_check` returned no violations. |
| B3 interpreter, optional LLM, explanation | PASS offline; PARTIAL online | Offline behavior and mocked provider/error paths pass. No live provider call was made and no API key was used. |
| B3 benchmark and split | PASS for dev | Independent oracle and split tests pass; dev benchmark is 48 decisions with all reported scores 1.0. Holdout not run. |
| Frontend exclusion | PASS | No frontend files changed; no npm install/build was run. |

### Public Python interfaces

B1 exports `Org`, `validate_org`, `discover_impact`, `discover_impact_conditioned`, `excluded_items`, `select_recipients`, `build_content`, `can_view`, `plan_reversal`, `plan_revision`, `can_transition`, `notification_id`, and `app.core.engine.RippleEngine`.

B3 exposes `interpret_text`, `polish_message`, `explain_impact`, `compute_expected_outcomes`, and `run_benchmark`. Existing signatures remain available. B2 calls B1 via `app.services.core_adapter` and `app.services.pipeline`.

## 2. Environment and setup

The tested environment is Python 3.14.7 in `backend/.venv`. Runtime and development dependencies are installed, including pytest, pytest-cov, FastAPI, Pydantic, pandas, openpyxl, HTTPX, and NetworkX. The Gemini SDK is optional and was not installed for offline verification. Installation succeeded after an approved network-enabled package install.

`.env.example` values are defaults/examples, not automatically loaded: application code does not load `.env`. The application reads only these environment variables:

| Variable | Default / accepted values | Required / missing behavior | Offline effect |
| --- | --- | --- | --- |
| `DB_PATH` | `ripple.db`; file path | Optional; falls back to root-relative DB | None |
| `MOCK_API` | `0`; exact `1` enables mock routes | Optional; normal DB app otherwise | `1` bypasses normal routers/SQLite |
| `LLM_ENABLED` | `0`; exact `1` enables provider calls | Optional; deterministic fallback otherwise | Keep `0` to avoid calls |
| `LLM_PROVIDER` | `gemini` | Only needed when enabled; unsupported/empty provider disables calls | No call |
| `GEMINI_API_KEY` | unset | Needed for live Gemini unless `LLM_API_KEY` is supplied | No call when absent |
| `LLM_API_KEY` | unset fallback | Optional fallback key | No call when absent |
| `LLM_MODEL` | `gemini-3.8-flash`; non-empty model name | Optional; code default used if absent/empty | Ignored while disabled |
| `LLM_TIMEOUT_SECONDS` | `10.0`; parsed as float, minimum `0.1` | Optional; invalid/missing uses default | Ignored while disabled |

All tests and the dev benchmark were run with LLM disabled and no API key. Full reader/behavior detail is in [`BACKEND_RUN_GUIDE.md`](BACKEND_RUN_GUIDE.md).

## 3. API and workflow verification

The real FastAPI app was exercised in-process with `TestClient` and a disposable SQLite database. This avoids binding a local TCP socket, which is restricted in the execution sandbox. The checks returned:

- `GET /api/health`: 200, `{"ok": true}`.
- `GET /api/employees`: 200, 30 employees.
- `POST /api/import`: 200, counts 30 employees, 120 work items, 132 dependencies, 60 decisions, 5 rules; no validation issues.
- `POST /api/replay` with `split=all`: 200, 54 processed and 6 held drafts.
- AI routes `/api/decisions/interpret` and `/api/decisions/{decision_id}/explain` appear in OpenAPI.
- SQLite contained 60 decisions, 251 impact rows, 221 notifications (202 actions + 19 corrections), and 389 audit rows. `PRAGMA foreign_key_check` returned no rows.

The full API suite also exercises create Draft, approval/processing, preview, reverse, notification transition/resolve, reset, dashboard, org summary, graph, audit, import/replay, authentication, visibility, and error envelopes. `POST /api/benchmark/run` was exercised on `dev` and returned a valid result.

| Endpoint group | Status |
| --- | --- |
| Health, employees, import, replay, reset | PASS |
| Dashboard, org summary, program graph | PASS |
| Decision create/list/detail/preview/approve/process/reverse | PASS |
| Decision revise | PARTIAL: route returns 501; implementation is deferred until revision response and notification delta semantics are settled |
| Notification list/transition/resolve | PASS |
| Audit | PASS |
| Benchmark route (`dev`) | PASS |
| Interpretation and explanation routes | PASS in offline test coverage; present in OpenAPI |

## 4. Security, transaction, and LLM checks

Serialized response tests cover Internal and Confidential viewers, including decision text, root and decider fields, impacts, paths, notifications, audit detail, and graph nodes/edges. A regression fix now passes the full decision row, including `root_work_id`, to the visibility check. This prevents an authorized decider from being incorrectly treated as restricted while keeping unauthorized graph metadata out of responses.

Transaction rollback, append-only audit behavior, duplicate approvals, concurrent approval/transitions, import/replay idempotency, reversal retry, and notification idempotency tests pass. SQL foreign-key enforcement itself is absent because the schema declares no foreign keys; the app performs referential validation.

Offline deterministic interpretation, polishing, and explanation paths pass. Provider behavior was tested with mocks, including failure/fallback paths; live Gemini behavior is **NOT TESTED**. The Gemini SDK is loaded lazily and is unnecessary when `LLM_ENABLED=0`.

## 5. Development benchmark and golden metrics

Development benchmark command:

```text
cd backend && .venv/bin/python -m app.benchmark.run --split dev
```

Result: 48 decisions; precision 1.0, recall 1.0, F1 1.0, redaction accuracy 1.0, action-status accuracy 1.0, zero failures. Oracle tests verify the benchmark oracle is independently implemented. Holdout was not run.

| Metric | Acceptance target | Actual | Status |
| --- | ---: | ---: | --- |
| Approved decisions | 54 | 54 | PASS |
| Draft decisions | 6 | 6 | PASS |
| Original action notifications | 202 | 202 | PASS |
| Original redacted action notifications | 28 | 28 | PASS |
| Withdrawn notifications | 19 | 19 | PASS |
| Correction notifications | 19 | 19 | PASS |
| Redacted correction notifications | 5 | 5 | PASS |
| Total redacted messages | 33 | 33 | PASS |
| Audit events | 335 | 389 | PARTIAL |

The audit mismatch is 54 events. Those are exactly the B1/B2 `approved` audit events (one for each approved decision); the other audit event counts and per-decision persisted outcomes match the B1 baseline. No code was altered to force the expected audit total. The target appears to exclude approvals, but that definition needs confirmation before changing audit behavior or the acceptance number.

## 6. Test suite and coverage

Executed from `backend/`:

```bash
.venv/bin/python -m pytest -q
.venv/bin/python -m pytest --cov=app --cov-report=term-missing -q
```

Both runs: **216 passed, 2 skipped**. The skips are review-flow cases with the reason “No review items in DB”; they are not counted as passes. Coverage: **92%** (3,350 statements, 257 missed). Warnings include Starlette's HTTPX deprecation, pandas Excel parsing deprecations, and two unclosed-connection `ResourceWarning`s in a skeleton test.

Test coverage is grouped as follows:

- B1 core and engine: `test_core_*.py`, `test_engine.py`.
- B2 database/repository: `test_api_db.py`, `test_b1_b2_integration.py`.
- B2 services/lifecycle: action, review, lifecycle, reversal, and service tests.
- B2 API/security: decisions, admin, visibility, leaks, golden, contract, and hardening tests.
- B3 interpretation/LLM: `test_interpret_service.py`, `test_interpret_llm.py`.
- B3 benchmark/split: `test_benchmark_oracle.py`, `test_split.py`.
- Cross-module integration: `test_b1_b2_integration.py`, API golden, lifecycle, and hardening tests.

## 7. Remaining limitations and final status

1. Confirm whether the golden audit target should exclude the 54 `approved` events; actual B1 and database totals agree at 389.
2. The revision endpoint returns 501, despite the contract fixture describing a 200 response. Freeze the B2 response/notification delta semantics before implementing it.
3. Database referential integrity is application-enforced; no SQL foreign-key constraints are declared.
4. Live Gemini and socket-bound Uvicorn have not been tested. In-process ASGI/API tests pass.
5. Two review queue tests remain skipped because their fixture does not seed review items.

The backend is ready for frontend integration at the API boundary, subject to the revision endpoint and audit target decisions. Overall acceptance remains **PARTIAL**, not full PASS.

## 8. Reproduction commands

```bash
python3.11 -m venv backend/.venv
source backend/.venv/bin/activate
python -m pip install -r requirements.txt -r backend/requirements-dev.txt
cd backend
python -m pytest -q
python -m pytest --cov=app --cov-report=term-missing -q
python -m app.benchmark.run --split dev
python -m uvicorn app.main:app --reload
```

For live Gemini testing only, install `backend/requirements-llm.txt` and explicitly configure the provider. Do not run the holdout benchmark without explicit approval.
