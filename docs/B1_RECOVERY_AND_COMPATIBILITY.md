# B1 Recovery and Compatibility Report

> This records the recovery baseline and earlier compatibility checks. For the
> current integrated status and test limitations, see
> [`BACKEND_INTEGRATION_ACCEPTANCE.md`](BACKEND_INTEGRATION_ACCEPTANCE.md).

Date: 2026-11-28
Branch: `integration/backend-b1-b2-b3`
Base: verified `main` at `070b864`
Source: preserved `stash@{0}` (`pre-pull preserve local B1 work`)

## Recovery safety and outcome

- Confirmed the checkout was on `main`, the Task 1 pre-flight report existed, and `stash@{0}` was present before creating this branch.
- Created `integration/backend-b1-b2-b3` from the verified `main` checkout. The stash remains intact and was not applied, popped, or dropped.
- Recovered the B1-owned core modules, B1 test files, and B1 documentation selectively from the stash's untracked-file parent. No bulk extraction was used.
- The workbook in the stash and `data/PS02_Ripple_Effect.xlsx` on `main` have the same SHA-256 (`8ef66dff7ac1aa07e4b438bc05eb172f8f9d87910f30b634b5b1bb0c42a5c8dd`); the current workbook was retained and not modified.
- Excluded the stashed `backend/app/__pycache__/engine.cpython-314.pyc` artifact.

## Recovered files

B1 implementation and test files recovered:

- `backend/app/core/README.md`
- `backend/app/core/clearance.py`
- `backend/app/core/columns.py`
- `backend/app/core/conditions.py`
- `backend/app/core/identity.py`
- `backend/app/core/impact.py`
- `backend/app/core/lifecycle.py`
- `backend/app/core/policy.py`
- `backend/app/core/reconcile.py`
- `backend/app/core/reversal.py`
- `backend/app/core/revision.py`
- `backend/app/core/engine.py` — B1's in-memory orchestrator, relocated from the conflicting `backend/app/engine.py` path.
- `backend/app/core/b1_ingest.py` — B1's canonical loader, relocated from the conflicting `backend/app/core/ingest.py` path.
- `backend/app/core/models.py` — B1-owned value models and the explicit shared-Issue adapter added during reconciliation.
- `backend/tests/test_core_conditions.py`
- `backend/tests/test_core_engine.py`
- `backend/tests/test_core_impact.py`
- `backend/tests/test_core_ingest.py`
- `backend/tests/test_core_lifecycle.py`
- `backend/tests/test_core_policy.py`
- `backend/tests/test_core_revision.py`
- `backend/tests/test_core_orchestrator.py` — recovered B1 `test_engine.py`, renamed to avoid replacing the current backend's test file; its imports now target the B1 core engine.
- `docs/B1_API_REFERENCE.md`
- `docs/B1_ENVIRONMENT_SETUP.md`
- `docs/B1_INTEGRATION_CHECKLIST.md`
- `docs/B1_INTEGRATION_GUIDE.md`

`backend/app/core/__init__.py` was updated to export the B1 API. `backend/app/core/README.md` was updated to describe the two retained organization/engine entry points and the integration boundary.

## Existing files preserved

- `backend/app/core/ingest.py` was retained unchanged. Current `backend/app/engine.py` imports `Org` from that module and expects the existing list/Pydantic model representation.
- `backend/app/engine.py` was retained unchanged. It is the current backend engine consumed by current B2 APIs/tests and by B3 benchmark code.
- `backend/tests/test_engine.py` was retained unchanged as the current backend's test suite.
- `backend/app/schemas.py`, `backend/app/db.py`, `backend/app/repo.py`, `backend/app/services/**`, `backend/app/api/**`, `backend/app/interpret/**`, `backend/app/llm/**`, `backend/app/benchmark/**`, `backend/app/split.py`, `contracts/**`, and all frontend files were not edited.
- The existing workbook was retained because it is byte-identical to the stash copy.

## Public B1 interfaces verified

The recovered B1 exports and signatures are:

```python
Org.load(path, source_mapping=WORKBOOK_COLUMN_MAP)
validate_org(org)
discover_impact(org, root_work_id)
excluded_items(org, root_work_id, impact)
select_recipients(org, decision, impact, cfg=PolicyConfig())
build_content(org, decision, employee_id, items, kind="action")
can_view(clearance, visibility)
CLEARANCE_RANK
plan_reversal(target_status, target_impact, target_notifications, target_is_reversal=False)
can_transition(from_status, to_status)
plan_revision(old_impact, new_impact)
```

`Org.load(path)` also accepts bytes-like inputs and binary streams, as documented by the recovered loader. `discover_impact` retains prerequisite-to-dependent direction. The graph stores outgoing dependents as `succ`.

The B1 in-memory orchestrator is available as `app.core.engine.RippleEngine` with `process`, `run_decisions`, and `run_all`. The existing `app.engine.RippleEngine` remains the current main backend engine. That split is deliberate to preserve the current backend implementation while making the recovered B1 suite independently targetable.

## Shared-model compatibility

- `ImpactItem` is imported from the current shared `app.schemas` and its fields match the B1 constructors used here.
- Current `app.schemas.Issue` has `details`, not B1's `ref`. B1 now has `CoreIssue` with the B1 `ref` attribute and `issue_to_api(issue)`, which maps `ref` to `Issue.details["ref"]`. Callers persisting or returning B1 issues should use this adapter.
- Current `app.schemas` does not define `ExcludedItem`, `ItemRef`, or `NotificationContent`. B1 supplies these as local Pydantic value models in `backend/app/core/models.py`; B2 must explicitly map them at its persistence/API boundary rather than treating them as frozen shared schemas.
- `ReversalPlan`, `NotifLite`, and `RevisionPlan` are B1 dataclasses. They do not directly match an API response model; B2 should serialize/map their fields in its service layer.
- B1 `Org` is a mapping-based representation (`employees`, `work`, `succ`, decisions as mappings). The retained `app.core.ingest.Org` is a list/Pydantic representation with `employees_by_id`, `work_items_by_id`, and `graph`. `app.core.Org` exports B1's type; `app.core.ingest.Org` remains the existing backend type. These are not interchangeable without an adapter.

## Revision seam

B1 retains the pure diff interface:

```python
plan_revision(old_impact, new_impact) -> RevisionPlan
```

It compares eligible recipient work-item sets and classifies recipients as `keep`, `update`, `withdraw`, or `add`. The service-level operation described in the backend reference (`plan_revision(org, original_decision, new_root_work_id)`) is a different responsibility. Per the integration design, a future B2 revision service must load the original decision and stored/original impact, calculate the revised impact with the B1 traversal API, invoke the B1 diff planner with both impact snapshots, then persist the changes. No B2 service or schema was changed here.

## Business-rule review

The recovered B1 code implements the documented choices for approval gating, prerequisite-to-dependent BFS, traversing closed work without notifying closed-item owners by default, clearance/item visibility filtering, stored-scope reversal planning, lifecycle transitions, recipient-scope revision diffs, and deterministic notification identity. Conditions default to unconditional propagation; False stops an edge and Unknown is surfaced for review. The supplied workbook was not edited and no workbook-specific decision/recipient mapping was added.

The recovered B1 README documents ambiguity decisions A1–A5. Those policy defaults remain as implemented in B1; the existing B2 engine has its own implementation and may diverge until integration is explicitly completed.

## Test and syntax results

Attempted the focused B1 suite:

```text
python3 -m pytest -q backend/tests/test_core_conditions.py backend/tests/test_core_engine.py backend/tests/test_core_impact.py backend/tests/test_core_ingest.py backend/tests/test_core_lifecycle.py backend/tests/test_core_policy.py backend/tests/test_core_revision.py backend/tests/test_core_orchestrator.py
```

Result: **not run** — the active Python 3.14 environment reports `No module named pytest`. Dependency checks also found `pandas`, `pydantic`, `fastapi`, `httpx`, `openpyxl`, `google.genai`, and `networkx` unavailable. No dependency or shared configuration was changed.

A non-importing AST syntax check parsed all 23 Python files under `backend/app/core/` and `backend/tests/test_core_*.py` with no syntax errors. `git diff --check` reported no whitespace errors. Runtime behavior and golden metrics therefore remain unverified in this environment.

## Remaining integration requirements

1. Install the repository's declared test/runtime dependencies in the intended project environment and run the focused B1 tests, then the full backend suite.
2. Add an explicit adapter between B1's mapping-based `Org` and the existing backend `Org` representation at the B2 boundary; do not replace either model implicitly.
3. Map `CoreIssue`, `ExcludedItem`, `NotificationContent`, `ReversalPlan`, and `RevisionPlan` to the current shared schemas/API shapes in B2-owned services.
4. Keep B1's pure `plan_revision(old_impact, new_impact)` and implement the service-level revision workflow in B2 only when authorized.
5. Confirm whether B3 evaluation should switch from current `app.engine.RippleEngine` to `app.core.engine.RippleEngine`. The current benchmark imports `app.engine`; it was intentionally left untouched.
6. Runtime-verify parity against README golden metrics and confirm B1 ambiguities A1–A5 against the team-frozen specification.

## Git scope

The branch contains the recovered B1 modules/tests/docs, B1 compatibility edits described above, and the prior Task 1 audit document. The stash is still present. No B2/B3 implementation files, shared schemas/contracts, frontend files, or workbook contents were changed.

## Later acceptance update

This report describes the B1 recovery step only. B2 and B3 integration were
performed in later tasks, and those changes remain in this worktree. The current
branch, intact stash, frontend check, dependency-install failure, SQLite smoke
result, unverified runtime tests, and final limitations are in
[`BACKEND_INTEGRATION_ACCEPTANCE.md`](BACKEND_INTEGRATION_ACCEPTANCE.md).
