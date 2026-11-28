# Backend Integration Pre-flight Audit

> Historical snapshot: this audit describes the initial checkout before B1/B2
> and B3 recovery/integration. It is superseded by
> [`BACKEND_INTEGRATION_ACCEPTANCE.md`](BACKEND_INTEGRATION_ACCEPTANCE.md),
> which records the current branch, stash, worktree, actual environment setup
> failure, routes, and acceptance status. The original stash is still intact.

**Scope:** read-only inspection of the pulled main tree and stash@{0}. No stash
operation or implementation file was changed. This report is against HEAD
070b864 on 2026-11-28. Frontend source was not inspected.

## 1. Verified Git state

Commands run:

- git status --short --branch → ## main...origin/main
- git branch --show-current → main
- git log -5 --oneline --decorate
- git stash list
- git stash show --stat --include-untracked stash@{0}
- git stash show --name-status --include-untracked stash@{0}

Main is clean at 070b864 (HEAD, origin/main, origin/HEAD). The five latest commits:

- 070b864 Merge branches 'main' and 'main' of https://github.com/AryanJha1207/ARIZE-InnoVedam
- 4ae7de7 docs: add comprehensive BACKEND_REFERENCE.md (1193 lines)
- 2ad7530 Merge pull request #1 from BhavyaPro-7/main
- b975ca3 Merge branch 'be3/interpretation' into main
- 088a4aa be3: add interpreter, Gemini LLM layer, independent oracle/benchmark, and B3 tests

Stash@{0} is present with message pre-pull preserve local B1 work. Git reports 28
paths and 3,387 inserted lines in its untracked-file portion. Its third parent
was inspected non-destructively. The stash was not applied, popped, dropped, or
otherwise changed.

## 2. Stash inventory and overlap

Stashed paths:

- B1 core: backend/app/core/README.md, __init__.py, clearance.py, columns.py,
  conditions.py, identity.py, impact.py, ingest.py, lifecycle.py, policy.py,
  reconcile.py, reversal.py, revision.py.
- B1 in-memory engine: backend/app/engine.py.
- B1 tests: test_core_conditions.py, test_core_engine.py, test_core_impact.py,
  test_core_ingest.py, test_core_lifecycle.py, test_core_policy.py,
  test_core_revision.py, and test_engine.py.
- Data: data/PS02_Ripple_Effect.xlsx.
- B1 documentation: docs/B1_API_REFERENCE.md, B1_ENVIRONMENT_SETUP.md,
  B1_INTEGRATION_CHECKLIST.md, B1_INTEGRATION_GUIDE.md.
- Incidental generated file: backend/app/__pycache__/engine.cpython-314.pyc.

| Stash path | Main status | Finding |
|---|---|---|
| backend/app/core/__init__.py | Exists | Different. Main exports only Org; stash exports the full B1 API. |
| backend/app/core/ingest.py | Exists | Different. Main has Pydantic-list Org; stash has mapping Org, retained-row validation, and bytes/stream loading. |
| backend/app/engine.py | Exists | Different public engine API and state model. |
| backend/tests/test_engine.py | Exists | Different tests for incompatible engine surfaces. Preserve both sets when integrating. |
| data/PS02_Ripple_Effect.xlsx | Exists | Byte-identical in Git. Do not replace. |

All other stashed core modules, test_core files, B1 docs, and core README are
new paths. The cache file is generated output, not source. Stash and working
tree state remain unchanged.

## 3. Current backend structure

| Area | Current main status |
|---|---|
| B1-adjacent core | core/__init__.py exports only Org. core/ingest.py defines the workbook loader and validator. No impact.py, policy.py, reversal.py, revision.py, conditions.py, or B1 module docs/tests exist on main. |
| Engine/pipeline | engine.py is a separate stateful engine. services/pipeline.py implements BFS, recipient grouping, content generation, and the DB pipeline. services/reversal.py performs DB-backed reversal. |
| B2 contract/persistence | schemas.py, db.py, repo.py, services/, and api/ exist. SQLite tables cover organization, decisions, impact, notifications, audit, action logs, review, and counters. |
| B3 | interpret/, llm/, benchmark/, split.py, and api/ai.py exist. The oracle imports NetworkX. |
| Tests | Engine, API, DB/repository, lifecycle, visibility, reversal, review, interpretation/LLM, benchmark, and split tests exist. |
| Contracts/data | contracts/API_CONTRACT.md, fixtures, data/PS02_Ripple_Effect.xlsx, and data/split.json exist. |
| Docs/setup | Root README, architecture, assumptions, backend reference, progress, runbook, freeze checklist, revision proposal, root requirements.txt, .env.example, Makefile, backend/pytest.ini exist. |

The current architecture is a modular monolith. B2's FastAPI app discovers
routers in app/api. Impact and policy logic is duplicated in services/pipeline.py
and engine.py; the full pure B1 module set is only in the stash.

## 4. Conflict and compatibility matrix

| Area | Current main status | B1 stash status | Required integration | Conflict/risk |
|---|---|---|---|---|
| B1 core | core exports only main Org; impact and policy rules are in services/pipeline.py. | Full B1 module set and exports. | Reconcile signatures and Org representation; call pure B1 logic from B2 services. | **High.** Replacing Org breaks B2, engine, B3 adapters, and tests. Stash imports schema models absent from main. |
| B1 engine | RippleEngine(org) uses typed Org; run_all calls process_decision(decision_id), returns self, stores list notifications/audit and impacts map. | RippleEngine(org, cfg, propagation_condition=None); process(decision_dict) returns created dicts; run_decisions/run_all and dictionary maps. | Choose engine boundary or adapt B2 services to B1 core. | **High.** Constructor/method signatures, output types, notification identity, and audit schema differ. |
| B2 schemas | schemas.py has ImpactItem. Issue fields are code/message/severity/details. Notification has top-level redacted and idempotency_key plus dict content. | Imports ExcludedItem, ItemRef, NotificationContent; creates Issue with ref. | Adapt outputs or coordinate a B2/F1-reviewed schema update. | **Blocking.** Main lacks ExcludedItem, ItemRef, NotificationContent in app.schemas. Stash policy and impact imports fail. ref is not a field in main Issue and may be discarded. Notification envelopes differ. |
| B2 database | SQLite DDL and transactions; stores impacts, exclusions, content/history, idempotency, audit, review. Decision table includes DB-only revises_id. | Pure planners; no DB code. | Persist B1 outputs and plans through B2 transactions. | **Medium/high.** B1 Org differs from DB-backed Org. Stash uses deterministic SHA notification IDs; B2 uses sequential N#### IDs plus SHA idempotency key. |
| B2 repository | SQL helpers load/save ImpactItem, notification, audit, review data. | No persistence. | Add adapters and persist outputs without reimplementing rules. | **Medium.** Current rows store content_json, history_json, idempotency_key; B1 serializes a different content shape. |
| B2 services | pipeline owns duplicate traversal/recipients/content; lifecycle, reversal, visibility services exist. | Corresponding pure functions/planners exist. | Replace duplicated logic only after parity tests and adapters. | **High.** Function signatures and return structures conflict (details below). |
| B2 API | Import/replay, decisions, revise, actions, audit, admin/org routes exist. | No API routes. | Keep B2 API ownership; wire services to agreed B1 APIs. | Revision route is currently 501. No API code should be copied from stash. |
| B3 interpreter | interpret/service.py returns current app.schemas.InterpretResult; adapter supports mapping/list work, employee, decision collections. | B1 Org has employees/work/decisions maps, succ and raw_edges. | Define a shared Org protocol/adapter. | B3 get_dependencies reads dependencies or edges, not raw_edges/succ; B1 graph dependencies disappear to that adapter. |
| B3 LLM | Gemini adapter, interpretation fallback, polish, and explanation exist. | No LLM in B1. | Keep optional LLM downstream of deterministic rules/redaction. | google-genai is imported at module scope but is not in requirements. |
| B3 benchmark | Independent NetworkX oracle and benchmark runner exist. | No oracle (correct ownership). | Keep oracle independent; pass it B1/B2 predictions. | networkx is imported but not declared. |
| B3 split | split.py and data/split.json exist. | No split implementation. | Keep B3 ownership. | make_split(B1_org) may receive no dependencies because adapter ignores raw_edges/succ. |
| B3 AI router | api/ai.py has router = APIRouter(prefix="/api"). | None in stash. | Current main auto-discovers it in non-mock mode. | It is auto-mounted, but missing google-genai can fail app import before startup even with LLM disabled. |
| Dependencies | Root requirements includes FastAPI, uvicorn, Pydantic v2, pandas, openpyxl, pytest, httpx, python-multipart. No backend/requirements.txt. | B1 imports pandas and shared schema types. | Coordinate one shared manifest. | google-genai, networkx, and pytest-cov are absent. |
| Environment | .env.example has MOCK_API, LLM_ENABLED, LLM_PROVIDER, LLM_API_KEY, DB_PATH. Code reads additional Gemini/model/timeout names. | B1 has no environment reads. | Reconcile docs/example with actual B3 configuration. | Provider docs list openai/anthropic, code enables Gemini only; blank provider in sample may disable calls. |
| Tests | Current B2/B3/API tests plus current test_engine.py. pytest.ini uses tests, pythonpath=.. | New test_core_*.py and different test_engine.py. | Keep current tests; add/rename B1 tests rather than replace. | The colliding test_engine.py versions test different engine APIs. |
| Documentation | README, backend reference and current docs exist. | Four B1 docs and core README are new. | Integrate B1 docs after checking claims against current types. | Some docs are stale, details below. |

## 5. Interface discrepancies

### Revision

docs/BACKEND_REFERENCE.md §12.2 expects:

    plan_revision(org: Org, original_decision: dict, new_root_work_id: str) -> RevisionPlan

Stash backend/app/core/revision.py implements:

    plan_revision(old_impact: list[ImpactItem], new_impact: list[ImpactItem]) -> RevisionPlan

The stash planner returns keep/update/withdraw/add lists of recipient IDs, not
per-item deltas. Main api/decisions.py ReviseBody has optional text, root_work_id,
and program_id. Main services/revision.py::revise_decision raises 501. Decide
whether B2 computes both scopes and calls a pure diff, or the planner computes
scope from original decision/new root. Also define UPDATE notification effects
and revision linkage: DB has revises_id, API schema does not.

### Interpretation result

Root README §7 describes an Interpretation model with decision_type as a
decision Literal, optional program/root/deliverable/reversal/instruction,
confidentiality_hint including Unknown, missing, and confidence. There is no
Interpretation class in current schemas.py. Actual InterpretResult is flat:
decision_type: str; optional program_id/root_work_id/deliverable/reverses_id/
instruction; confidentiality_hint Literal Internal/Confidential/Unknown with
default Internal; missing list default empty; confidence default 1.0. It has no
status, nested interpretation, or questions. Current B3 interpreter/router and
fixtures use this flat shape. Documentation's clarification flow should be
expressed through missing unless the shared contract is changed deliberately.

### Explanation result

Current ExplainResponse fields are decision_id, summary, affected_items_count,
recipients_count, reasons. Router fixture and implementation agree.
explain_impact_with_source(detail) returns ExplainResponse; explain_impact(detail)
returns str. Callers must use the variant matching their expected return type.

### LLM configuration discrepancies

| Name | Code behavior | Docs/example discrepancy |
|---|---|---|
| LLM_PROVIDER | Adapter default is gemini; only gemini is accepted. | README/Backend Reference lists gemini, openai, anthropic. .env.example sets blank; if loaded while enabled, blank does not select Gemini. |
| LLM_API_KEY | Fallback key, after GEMINI_API_KEY. | Listed in .env.example and docs. |
| GEMINI_API_KEY | Preferred key over LLM_API_KEY. | Not listed in .env.example or Backend Reference environment table. |
| LLM_MODEL | Default gemini-3.8-flash; blank falls back. | Not listed in .env.example or Backend Reference table. |
| LLM_TIMEOUT_SECONDS | Float; default 10.0 seconds; invalid ignored; clamps to >=0.1. | Not listed in .env.example or Backend Reference table. |
| LLM_ENABLED | Defaults off; gates interpreter fallback, polishing, and adapter calls. | Consistent with sample. |

Only Gemini is implemented despite broader provider values in docs. A key alone
does not enable LLM calls; LLM_ENABLED must equal "1". Keep real credentials out
of source control.

### Dependencies and router discovery

requirements.txt omits google-genai and networkx. google.genai is imported at
module scope in llm/adapter.py, loaded through llm/explain.py and api/ai.py.
In normal mode, main.py imports all api package modules through
pkgutil.iter_modules, so missing google-genai can break app startup even while
LLM is disabled. benchmark/oracle.py imports networkx at module scope, so
benchmark imports fail without it. pytest-cov is also absent for coverage runs.

main.py does auto-discover api/ai.py in non-mock mode and mounts its router with
the global auth dependency. MOCK_API=1 returns before this discovery and mounts
mock routers instead.

### Decision detail and revision endpoint

Implemented viewer-filtered seam:

    get_decision_detail(decision_id: str, viewer_id: str) -> DecisionDetail

It manages a connection, resolves the viewer, builds detail, filters
notifications/audit, and applies restrict_detail. A signature test and leak
tests exist, but could not be run here.

Revision is still 501. api/decisions.py exposes POST
/api/decisions/{decision_id}/revise; services/revision.py::revise_decision(...)
raises ApiError(501, "not_implemented", ...). A test asserts this behavior.

## 6. B1 schema and Org compatibility risks

Main Org uses lists of Pydantic Employee, WorkItem, Dependency, Decision, Rule,
with employees_by_id, work_items_by_id, decisions_by_id and graph indexes.
Stash Org uses employees/work/succ mappings and list-of-dict decisions plus raw
rows. B2 services directly access the main fields; replacing Org wholesale will
break them. B3 adapter handles some list/mapping variants but does not inspect
raw_edges/succ for dependencies.

Specific schema mismatches:

- Stash impact.py imports ExcludedItem from app.schemas; main has no ExcludedItem.
- Stash policy.py imports ItemRef and NotificationContent from app.schemas; main
  defines neither there. B3 has local similar classes in interpret/_compat.py.
- Main Issue has details but no ref; stash constructs Issue(ref=...).
- Main Notification has idempotency_key and top-level redacted; stash engine
  stores no matching envelope and nests redacted in content.
- Main pipeline discover_impact(org, root_work_id) returns impact and excluded
  tuples; stash discover_impact(org, root) returns only impact, while
  excluded_items is separate.
- Main select_recipients(org, impact_items) returns owner to work-ID lists;
  stash select_recipients(org, decision, impact, cfg) returns ImpactItem lists.
- Main build_content(org, decision, recipient_id, work_ids, redacted) returns
  dict; stash build_content(org, decision, employee_id, items, kind="action")
  returns NotificationContent.

Do not alter frozen schemas/contracts without the designated review. These
require an adapter or coordinated schema decision before restoring imports.

## 7. Test and documentation status

There is root requirements.txt but no backend-specific requirements. backend/
pytest.ini expects execution from backend/ (or make test). In this environment,
pytest, pandas, pydantic, FastAPI, httpx, openpyxl, google.genai, and networkx
are unavailable. python3 -m pytest -q fails immediately with No module named
pytest. No tests ran; historical documentation counts are not a current run.

Documentation drift:

- docs/PROGRESS.md says api/ai.py has not landed; it is present and auto-mounted.
- docs/BACKEND_REFERENCE.md names a prior commit, while HEAD is 070b864.
- docs/PROGRESS.md P8 describes 360 audit events; project README/reference state
  other totals, and an earlier local B1 audit measured 389. The metric definition
  needs reconciliation before golden results are authoritative.

## 8. Recommended integration sequence

1. Keep stash@{0} intact. Do not restore the Python cache file. The workbook is
   identical on main; do not replace it.
2. Resolve shared schema differences with B2: adapt B1 to current schemas or
   coordinate a B2/F1-approved schema/fixture change. Do not invent types in B1.
3. Define a stable Org protocol/adapter while retaining B2's DB-backed Org API;
   make B3's dependency adapter understand that protocol.
4. Reconcile B1 core function signatures with services/pipeline.py and write
   parity tests for impact, exclusions, recipients, content/redaction/order.
5. Choose the engine boundary: reference/test harness or B2 orchestration over
   pure B1 functions. Do not replace the main engine without updating callers.
6. Agree on revision planning scope, planner signature, notification delta,
   revised-decision linkage, and DB transaction; then replace the 501 stub.
7. Align requirements and environment docs with actual imports, especially
   google-genai and networkx; verify clean install and startup with LLM disabled.
8. Align InterpretResult docs/fixtures with actual flat schema; preserve
   ExplainResponse and distinguish the two explanation functions.
9. Run B1, B2 API, B3 interpretation/benchmark, then full backend and golden
   tests. Keep B3's oracle independent.
10. Update stale docs and obtain cross-role review before frozen contract changes.

## 9. Exact paths to restore or reconcile

New B1 source/docs/tests paths that do not overlap main:

    backend/app/core/README.md
    backend/app/core/clearance.py
    backend/app/core/columns.py
    backend/app/core/conditions.py
    backend/app/core/identity.py
    backend/app/core/impact.py
    backend/app/core/lifecycle.py
    backend/app/core/policy.py
    backend/app/core/reconcile.py
    backend/app/core/reversal.py
    backend/app/core/revision.py
    backend/tests/test_core_conditions.py
    backend/tests/test_core_engine.py
    backend/tests/test_core_impact.py
    backend/tests/test_core_ingest.py
    backend/tests/test_core_lifecycle.py
    backend/tests/test_core_policy.py
    backend/tests/test_core_revision.py
    docs/B1_API_REFERENCE.md
    docs/B1_ENVIRONMENT_SETUP.md
    docs/B1_INTEGRATION_CHECKLIST.md
    docs/B1_INTEGRATION_GUIDE.md

Must compare/merge rather than overwrite:

    backend/app/core/__init__.py
    backend/app/core/ingest.py
    backend/app/engine.py
    backend/tests/test_engine.py

Already identical:

    data/PS02_Ripple_Effect.xlsx

Exclude backend/app/__pycache__/engine.cpython-314.pyc. Restoring the new paths
alone does not resolve schema, Org, or B2 service integration.

## 10. Pending decisions

- What is the stable shared Org representation?
- Should B1 adapt output to current schemas, or will B2/F1 coordinate approved
  schema changes?
- Does B2 pass old/new impacts to the revision planner, or should B1 compute
  them from original decision and new root?
- How should UPDATE map to notification item deltas and revises_id linkage?
- Is Gemini the only supported provider, or are OpenAI/Anthropic intended too?
- Should Gemini key/model/timeout settings be added to .env.example and docs?
- Which audit count is authoritative: 335, 360, or 389, and which events count?
- What shared pinned dependencies include all B1/B2/B3 runtime and test needs?

This audit does not choose among these integration options.
