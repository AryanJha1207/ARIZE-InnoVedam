# ROLE B1 — Core Rules Engine & Data Integrity (Backend 1)

## Mission
You own the **deterministic brain**: the pure-Python rules that turn the workbook + an approved decision into the exact impacted work items, recipients, redaction and reversal plan. This is where most benchmark marks (affected stakeholders 3, indirect impact 2, reversal/draft 2, confidentiality 1) are won or lost. No DB, no HTTP, no LLM in your code — pure functions that are trivial to test.

## You OWN (edit freely)
`data/` (read-only: never modify the workbook) · `backend/app/core/**` · `backend/app/engine.py` · `backend/tests/test_core_*.py` (+ the existing `tests/test_engine.py`) · `backend/app/core/README.md` (create)

## You must NOT touch
`schemas.py` (propose changes to B2), `db.py/repo.py/services/api/**`, `interpret/**`, `llm/**`, `benchmark/**`, `split.py`, anything in `frontend/`, `contracts/`.

## Already built (read it first — 15 min)
`core/ingest.py` (Org.load, validate_org) · `core/impact.py` (discover_impact BFS, excluded_items) · `core/policy.py` (PolicyConfig, select_recipients, build_content, render_message, can_view) · `core/reconcile.py` · `core/reversal.py` (plan_reversal pure) · `core/lifecycle.py` · `engine.py` (in-memory orchestrator = semantic reference). 13 tests pass.

## Frozen interfaces you expose (B2 and B3 depend on these — do not change signatures; extend with optional args only)
```python
Org.load(path) -> Org ; validate_org(org) -> list[Issue]
discover_impact(org, root_work_id) -> list[ImpactItem]
excluded_items(org, root_work_id, impact) -> list[ExcludedItem]
select_recipients(org, decision: dict, impact, cfg=PolicyConfig()) -> dict[recipient_id, list[ImpactItem]]
build_content(org, decision: dict, employee_id, items, kind="action") -> NotificationContent
can_view(clearance, visibility) -> bool ; CLEARANCE_RANK
plan_reversal(target_status, target_impact, target_notifications: list[NotifLite]) -> ReversalPlan
can_transition(from_status, to_status) -> bool
plan_revision(old_impact, new_impact) -> RevisionPlan      # STRETCH (stub raises NotImplementedError)
```
`decision` dicts use workbook column names (`decision_id, root_work_id, decider_id, decision_type, visibility, decision_text, reverses_id, status`).

## Deliverables (in order)
**H0–2 (P0) Verify & lock semantics**
1. Run the tests; re-derive on paper: W002 root impact = {W002,W003,W004,W005,W006,W009,W010}; B008 recipients = E012, E015, E030 (W076 closed → E017 not notified).
2. Add the missing tests: closed root (B028, B031), reversal of unknown / Draft target (`review_reason`), reversal of a reversal, two decisions on the same root (B001/B013/B037 — independent notifications), item-level visibility guard, `validate_org` negative cases (missing owner, bad clearance, dangling reversal target), cycle in synthetic graph, duplicate edges.
3. Property test: on random DAGs `discover_impact` set == `networkx.descendants ∪ {root}`.

**H2–6 (P0) Harden**
4. `validate_org`: add duplicates (ids), `reverses_id` must reference an *earlier* decision, `cycle_detected` (warning), `visibility` values, date parsing. Make `Org.load` accept a path **or** bytes (for upload). Introduce `core/columns.py`: one dict mapping source column → canonical field (the v2 schema-mapping seam). No Excel column name may appear outside ingest.
5. `policy.py`: item-level guard in `build_content` (never list an item whose `visibility` exceeds recipient clearance — none in current data, covers jury data); load clearance ladder from a dict (not hard-coded `if`s); add `PolicyConfig` fields: `closed_item_notifies_owner=False`, `notify_decider_if_owner=True`. Document ambiguities A1–A5 in `core/README.md` with the exact switch for each.
6. Make `engine.py` and B2's DB flow provably identical: expose `engine.run_all()` outputs used as golden regression (54 approved, 202 actions, 28 redacted, 19 withdrawn, 19 corrections, 335 audit events). B2 will assert equality against these numbers.

**H6–12 (P1)**
7. `plan_revision(old_impact, new_impact)` → keep/update/withdraw/add per recipient (diff by recipient and by item set). Tests incl. "revision removes a branch" and "adds a branch".
8. Explanations: `impact.py` already stores `path` and `reason`; add `describe_exclusion` variants if useful (e.g., "different program") — keep strings stable (UI and fixtures depend on them).

**H12–20 (P2)**
9. Edge-condition hook: `PropagationCondition(edge, decision) -> True|False|Unknown` (default always True). Unknown ⇒ item flagged, goes to review queue. Do **not** enable any condition on this dataset.
10. Pair-review B2's service code and B3's oracle for any rule misreading (you are the rules referee).

## Acceptance criteria
- `python -m pytest -q` green; coverage on `core/` ≥ 90%.
- Running `RippleEngine(Org.load(...)).run_all()` reproduces the reference numbers in SHARED_CONTEXT §3.
- No import of FastAPI/sqlite/LLM in `core/`.

## Hand-offs
- B2 consumes your functions from hour 0 (they exist). Tell B2 in the PR description if behavior changes.
- B3 writes an *independent* oracle — never share implementation code with B3 (independence is the point). Discuss rule interpretation only.

## Pitfalls
Direction (prereq→dependent); closed items are traversed not notified; one notification per distinct owner; reversal reuses stored scope; never delete history; NaN → None for blank `manager_id`/`reverses_id`.
