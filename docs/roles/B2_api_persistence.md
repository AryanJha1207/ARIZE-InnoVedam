# ROLE B2 — Persistence, API, Lifecycle & Integration (Backend 2, integrator)

## Mission
You turn the pure core into a running system: SQLite persistence, FastAPI endpoints, decision lifecycle, action tracking, the **restricted-view (confidentiality) layer**, audit — and you are the **integrator** who owns the contract and merges. Your first deliverable within an hour unblocks both frontend engineers.

## You OWN
`backend/app/schemas.py` · `db.py` · `repo.py` · `services/**` · `main.py` · `api/{org,decisions,notifications,audit,admin}.py` · `contracts/**` · `tools/make_fixtures.py` · `backend/tests/test_api_*.py` · `docs/` · repo setup (`requirements.txt`, `Makefile`/scripts, root README run instructions, CORS, `.gitignore`)

## You must NOT touch
`core/**` (B1), `interpret/**`, `llm/**`, `benchmark/**`, `split.py`, `api/ai.py` (B3), `frontend/**`.

## Depends on (all exist as working code/stubs)
- B1 core: `Org.load, validate_org, discover_impact, excluded_items, select_recipients, build_content, plan_reversal, can_transition, can_view`.
- B3 (stubs exist, signatures frozen): `interpret.service.interpret_text(text, org, visibility=None) -> InterpretResult`; `llm.polish.polish_message(content) -> str`; `llm.explain.explain_impact(detail) -> str`; `benchmark.run.run_benchmark(split, org) -> BenchmarkResult`.

## Interfaces you provide to others
- **HTTP API exactly as `contracts/API_CONTRACT.md`** (frontend).
- To B3: `services/decisions.py: get_decision_detail(decision_id: str, viewer_id: str) -> DecisionDetail` (viewer-filtered; B3's explain endpoint calls it). Create the signature in hour 1.
- Router auto-discovery in `main.py`: include every `app/api/*.py` module that exposes `router` (so B3's `api/ai.py` plugs in without editing your file).

## Deliverables (in order)
**H0–1 (P0) UNBLOCK THE FRONTEND — do this first**
1. FastAPI app + `GET /api/health`, CORS for `http://localhost:5173`, `X-User` dependency (401 if missing/unknown), error handlers producing `ErrorResponse`, router auto-discovery.
2. **Mock mode** `MOCK_API=1`: every endpoint in the contract returns the matching fixture from `contracts/fixtures/` (by static mapping). Frontend integrates against real HTTP from hour 1. Push to `main` and announce.
3. Create `services/decisions.py` with the `get_decision_detail` signature (can raise NotImplementedError) so B3 can import.

**H1–6 (P0) Persistence & lifecycle**
4. `db.py`: schema from README §5 (tables: employees, work_items, dependencies, decisions, decision_impacts, notifications, action_logs, audit_logs, review_queue) with `tenant_id='default'` columns; `audit_logs` append-only via triggers (`RAISE(ABORT)` on UPDATE/DELETE); `notifications.idempotency_key UNIQUE`.
5. `POST /api/import` (default bundled workbook or uploaded file) → `Org.load` + `validate_org`; blocking issues ⇒ 422; loads 60 workbook decisions with given status, `processed=false`.
6. `POST /api/decisions` (calls B3 interpret; stores **Draft**, decider = X-User, no impact/no notifications, audit `decision_received`+`interpretation_validated`), `GET /api/decisions`, `GET /api/decisions/{id}`.
7. `approve` / `process` / `reverse` services: R1 gate → `discover_impact` → persist `decision_impacts` → `select_recipients` → `build_content` → `polish_message` (only if `LLM_ENABLED=1`, never on redacted facts change) → notifications with idempotency key → audit events. Reverse: load stored scope + notifications → `plan_reversal` → apply updates → create corrections → mark target `Reversed` → audit. **All in one DB transaction.**
8. `POST /api/notifications/{id}/transition` with `can_transition`, recipient-only, action log + audit; `GET /api/notifications`.

**H6–12 (P0/P1)**
9. **`services/visibility.py` — the restricted-view layer** implementing contract §2 for decisions, detail, audit, graph, notifications. One module, used by all routers; nothing else decides redaction.
10. `replay` (workbook decisions in timestamp order, split-aware using `data/split.json`), `reset`, `dashboard`, `org/summary`, `programs/{p}/graph`, `preview`, audit endpoint, `resolve`, benchmark route (calls B3).
11. **Golden tests** `tests/test_api_golden.py`: after `import` + `replay(all)` the DB must reproduce B1's reference numbers (54 approved processed, 6 held, 202 actions, 28 redacted, 19 withdrawn, 19 corrections, 335 audit events), and the P008 story must structurally match the fixtures (`decision_detail_B008_*`, `…B010…`, audit files). Also: draft creates zero notifications; restricted view leaks nothing (grep response JSON for the decision text, root id, decider id); forbidden/transition errors; idempotent approve; concurrent double-approve.

**H12–20 (P1/P2)**
12. Revision endpoint (uses B1 `plan_revision`) — stretch. Review queue for `reversal_needs_review`/blockers/clarification requests surfaced in `DecisionDetail.review_items`.
13. Run commands & docs: `make dev` (uvicorn + vite), `.env.example` (`MOCK_API`, `LLM_ENABLED`, `LLM_PROVIDER`, `LLM_API_KEY`, `DB_PATH`), one-page run guide in root README.

## Integrator duties (continuous)
- You approve contract changes together with F1; update schemas.py, types.ts (F1 edits it — you just review), API_CONTRACT.md, fixtures in the same PR; run `python tools/make_fixtures.py`.
- Merge order: B1 → B2 → B3 → F1 → F2 (core, then API, then plugins, then UI); keep `main` runnable.
- Checkpoints: **H8** first end-to-end (FE → real API: draft → approve → notifications); **H16** full demo flow + dev benchmark; **H20** freeze + holdout run (B3).

## Acceptance
`pytest` green; mock mode and real mode return shape-identical payloads (test by validating real responses with `schemas.py` models); `grep` of restricted-view JSON finds no confidential strings; every state change has an audit row.

## Pitfalls
Never recompute scope on reversal — load stored `decision_impacts`; never delete rows; redaction only in `visibility.py`; the decider and their manager see all notifications of the decision only if they pass `can_view`; return `DecisionDetail` from every decision mutation; NaN/None handling for `reverses_id`.
