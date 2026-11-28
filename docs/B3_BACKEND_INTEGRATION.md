# B3 Backend Integration

## Interfaces and ownership

| B3 interface | Implementation | Integration boundary |
| --- | --- | --- |
| `interpret_text(text, org, visibility=None) -> InterpretResult` | `backend/app/interpret/service.py` | `services/decisions.py` uses it to create Draft decisions; `api/ai.py` exposes it for clarification. |
| `polish_message(content) -> str` | `backend/app/llm/polish.py` | `services/messaging.py` calls it only when `LLM_ENABLED=1`, after B1 has built safe notification content. |
| `explain_impact(detail) -> str` | `backend/app/llm/explain.py` | `api/ai.py` gets viewer-filtered detail from `services/decisions.get_decision_detail`. |
| Independent expected outcomes | `backend/app/benchmark/oracle.py` | Uses `networkx`; does not import B1 impact or recipient-selection functions. |
| Split and benchmark | `backend/app/split.py`, `backend/app/benchmark/run.py` | Benchmark accepts `dev`, `holdout`, and `all`; the default CLI split is `dev`. |

The current shared Pydantic schemas are authoritative. `InterpretResult.missing` carries clarification fields; the interpreter does not add a separate clarification response shape. `ExplainResponse` is returned by the explain route. No shared schema changes were made.

## B2 call sites and routes

Decision creation obtains the active organization through `orgcache`, calls `interpret_text`, merges explicit structured request fields over inferred values, validates the selected root and reversal target, and writes a Draft plus audit events. It does not compute impact or send notifications during creation. The interpreter itself does not persist or approve decisions.

The AI router is `backend/app/api/ai.py`. `main.py` discovers modules under `app.api` and includes any `router`; it mounts the router with the existing `auth.require_user` dependency. The interpret endpoint also requires `X-User`. The explain endpoint calls `get_decision_detail(decision_id, viewer_id)` and passes only its filtered result to the explanation builder. The B3 router was not manually mounted a second time.

Decision creation now calls B3's interpreter directly. Unexpected interpreter errors are allowed to reach the API error handler instead of silently switching to a second B2 parser. A regression test covers this boundary.

## B1 boundary and safety

The interpreter uses the active organization mappings to resolve exact program/deliverable pairs. Fuzzy matches remain clarification results. LLM suggestions are validated against organization-owned records; reversal suggestions must reference an existing decision and use that target's stored root and program. Invalid or non-string input produces a clarification result.

The LLM receives only the already-redacted notification message when polishing. Post-checks reject unknown IDs or numbers, changed work-item scope, unsupported vocabulary, and decision/reversal details absent from redacted copy. Any rejected or unavailable result falls back to the original deterministic message. Explanations are based on viewer-filtered `DecisionDetail`; restricted details use a deterministic template and are not sent to the model. Model explanations are accepted only when IDs, numbers, and vocabulary are drawn from that permitted template. The provider cannot approve, compute impact, choose recipients, change notification state, or persist data.

## LLM configuration

Actual code reads:

| Variable | Behavior |
| --- | --- |
| `LLM_ENABLED` | Defaults to disabled (`0`); only exact value `1` enables calls. |
| `LLM_PROVIDER` | Defaults to `gemini` when unset. Other values disable calls. An explicitly empty value is unsupported. |
| `GEMINI_API_KEY` | Preferred provider key. |
| `LLM_API_KEY` | Fallback key if `GEMINI_API_KEY` is absent or empty. |
| `LLM_MODEL` | Defaults to `gemini-3.8-flash`. |
| `LLM_TIMEOUT_SECONDS` | Defaults to 10 seconds; invalid values fall back to that default. |
| `DB_PATH` | B2 database path; defaults to `ripple.db`. |
| `MOCK_API` | B2 mock API switch; defaults to normal database-backed mode. |

The Gemini SDK is imported lazily, so absent SDK, key, provider support, timeout, or network failure leaves deterministic behavior available. The root `.env.example` now lists the supported variables and Gemini defaults; the app does not load it automatically. Export its values or configure the process environment when enabling Gemini.

## Benchmark and split protection

The oracle builds its own directed graph with prerequisite-to-dependent edges and uses `networkx` reachability. It evaluates decisions in timestamp and ID order, reuses prior outcomes for reversals, and checks affected work, recipients, redaction, and action state. Mismatches are listed with decision IDs. The current runner obtains predicted outcomes from `app.engine.RippleEngine` and expected outcomes from the independent oracle.

`data/split.json` remains unchanged: 48 development decisions and 12 holdout decisions, with reversal pairs kept together. The integration flow must run the development benchmark first. The holdout benchmark was not run as part of this work.

## Dependencies and source availability

The repository has root `requirements.txt`; there is no `backend/requirements.txt`. The oracle's `networkx` dependency is declared in the root file. Live Gemini calls use optional `google-genai`, declared separately in `backend/requirements-llm.txt`. Test coverage support is in `backend/requirements-dev.txt`.

The requested `docs/B3_INTEGRATION_REFERENCE.md` was not present in the checkout, so implementation checks used the actual source and `contracts/API_CONTRACT.md` instead.

## Verification and limitations

The B3 tests cover all 60 source decisions, reversal resolution, clarification cases, LLM offline/error paths, polishing checks, viewer-restricted explanation, AI routes, oracle mutation detection, and split stability. New checks cover malformed non-string input, invalid model-proposed reversal targets, preservation of the notification work scope, added IDs in explanations, and explain-route use of the B2 filtered detail service.

Verification commands and outcomes for this checkout:

- `cd backend && .venv/bin/python -m pytest -q` — **216 passed, 2 skipped** in the integrated backend suite.
- `cd backend && .venv/bin/python -m app.benchmark.run --split dev` — **PASS**: 48 decisions, precision/recall/F1/redaction accuracy/action-status accuracy all 1.0, no failures. Holdout was not evaluated.
- Offline and mocked-provider behavior ran with no live API key. Live Gemini calls remain untested. The complete results and audit metric discrepancy are in [`BACKEND_INTEGRATION_ACCEPTANCE.md`](BACKEND_INTEGRATION_ACCEPTANCE.md).

Task 4 changed no frontend files, shared schemas, contracts, workbook, split file, B2 services, or main application factory. Task 5 added the missing benchmark dependency to root requirements, optional dependency manifests, and aligned `.env.example`. Earlier B1/B2 integration changes remain in the worktree.
