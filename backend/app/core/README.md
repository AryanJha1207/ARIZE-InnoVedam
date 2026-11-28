# B1 deterministic core

`app.core` is deterministic business logic owned by B1. It has no database,
HTTP, FastAPI, frontend, benchmark, or LLM dependency. `app.core.engine` provides B1 in-memory orchestration over the core. The
existing `app.engine` module is retained for the current B2/B3-facing backend. Pydantic response/domain models in
`app.schemas` are consumed by the core but remain owned by B2; B1 does not
define or alter their shapes.

## Modules

- `columns.py` maps workbook sheet/header names to canonical row fields and
  normalizes blank cells.
- `b1_ingest.py` loads workbooks into B1 `Org`, preserves canonical source rows, and
  validates references, values, duplicates, reversals, and graph structure.
- `impact.py` discovers deterministic breadth-first scope and exclusions.
- `conditions.py` defines the optional three-valued edge condition interface.
- `clearance.py` centralizes clearance ranks and fail-closed access comparison.
- `policy.py` selects eligible recipients and builds visibility-filtered content.
- `lifecycle.py` contains approval and action-transition checks.
- `reconcile.py` decides the status change for an action during reversal.
- `reversal.py` plans changes from stored impact and notification records.
- `revision.py` compares recipient work-item sets between impact snapshots.
- `identity.py` creates stable notification IDs.
- `engine.py` processes decisions and reversals in memory, with audit events.

The pre-existing `app.core.ingest.Org` is retained because the current backend
engine imports it directly. B1 public APIs use `app.core.Org` from
`app.core.b1_ingest`; B2/B3 compatibility work must map between these two Org
representations rather than replacing the existing importer. B1-only engine tests
exercise `app.core.engine.RippleEngine`.

## Canonical organization and workbook ingestion

`Org` stores canonical `employees`, `work`, `succ`, and `decisions` indexes.
`succ` maps each prerequisite work ID to its dependent work IDs. The original
canonical employee, work, dependency, and decision rows are also retained so
validation can report malformed and duplicate rows even when indexes use the
first usable value for a repeated key. Workbook-specific headers belong only in
`columns.py` and ingestion.

`Org.load(path, source_mapping=WORKBOOK_COLUMN_MAP)` accepts a path,
path-like object, bytes-like data, or binary stream. It loads the required
Employees, Work_Items, Dependencies, and Decisions sheets. `validate_org(org)`
returns deterministic `CoreIssue` records and does not mutate the organization.
Malformed dependency rows are retained and reported; unsupported relationships
are not inserted into the impact graph. Duplicate dependency edges are
deduplicated for traversal and reported by validation.

Validation issue codes currently emitted include:

- Ingestion/schema: `missing_column`, `duplicate_employee_id`,
  `duplicate_work_id`, `duplicate_decision_id`.
- Employees: `missing_employee_id`, `missing_employee_field`, `bad_clearance`,
  `missing_manager`.
- Work: `missing_work_id`, `missing_program`, `missing_deliverable`,
  `missing_work_field`, `missing_owner`, `bad_status`, `bad_visibility`,
  `bad_due_date`.
- Dependencies: `missing_dependent`, `missing_prerequisite`,
  `unsupported_relationship`, `duplicate_dependency`, `self_dependency`,
  `cross_program_dependency`, `cycle_detected`.
- Decisions and reversals: `missing_decision_id`, `invalid_timestamp`,
  `missing_program`, `missing_decision_text`, `missing_root`,
  `root_program_mismatch`, `missing_decider`, `bad_decision_type`,
  `bad_decision_status`, `bad_decision_visibility`,
  `missing_reversal_target`, `reversal_type_mismatch`,
  `reversal_target_not_earlier`, `ineligible_reversal_target`.

Blocking issues mean data should not be processed as valid. Warnings currently
include missing manager references, cross-program edges, and cycles. A cycle is
reported but traversal remains safe through a visited set. The validator does
not repair or remove source rows.

## Public interfaces

```python
Org.load(path_or_bytes, source_mapping=WORKBOOK_COLUMN_MAP)
validate_org(org)
discover_impact(org, root_work_id)
excluded_items(org, root_work_id, impact)
select_recipients(org, decision, impact, cfg=PolicyConfig())
build_content(org, decision, employee_id, items, kind="action")
can_view(clearance, visibility)
plan_reversal(target_status, target_impact, target_notifications,
              target_is_reversal=False)
can_transition(from_status, to_status)
plan_revision(old_impact, new_impact)
```

`from app.core import plan_revision` is supported. Additional exports include
`PolicyConfig`, `CLEARANCE_RANK`, `approval_gate`, `reconcile_status`,
`notification_id`, `PropagationEdge`, `PropagationOutcome`,
`evaluate_propagation_condition`, `discover_impact_conditioned`, and
`ImpactDiscovery`.

## Impact, recipients, and visibility

`discover_impact(org, root_work_id)` includes the root and follows dependency
edges **prerequisite → dependent** with deterministic breadth-first traversal.
It includes transitive dependents, traverses closed work, and is cycle-safe.
Each `ImpactItem` contains depth, kind, predecessor, path, owner, status,
notification eligibility, and a reason. Exclusions are other items in the
root's program that were not reached.

`select_recipients` groups eligible open work by distinct owner and orders
recipients and work deterministically. Closed work is traversed but does not
create a recipient by default. `PolicyConfig.closed_item_notifies_owner`
defaults to `False`; `notify_decider_if_owner` defaults to `True`.

`CLEARANCE_RANK` defines `Internal < Confidential`. `can_view` returns false
for unknown clearance or visibility values. `build_content` checks decision
visibility and each work item's visibility server-side. It includes only the
recipient's permitted items. Redacted content omits decision type, decision
text, and decider; its message uses generic safe context. Unknown work-item
visibility is restricted. The B1 core does not send content to an LLM.

## Lifecycle, reversal, revision, and identity

Only `Approved` decisions pass `approval_gate`; drafts are held by the engine
without action notifications. `can_transition` exposes the allowed action
state transitions; reconciliation is separate and system-driven.

`plan_reversal` uses stored impact and action work IDs. Pending actions become
Withdrawn; acknowledged, in-progress, completed, or blocked actions become
ReviewRequired. It plans correction content for each original action recipient
and returns a review reason when the target is not eligible or stored impact is
incomplete. The engine preserves notification history, uses the reversal's
visibility when building corrections, and makes replay idempotent. Reversal of
a reversal goes to review.

`plan_revision(old_impact, new_impact)` computes each recipient's eligible
open work-ID set and returns sorted `keep`, `update`, `withdraw`, and `add`
recipient lists. It does not depend on workbook IDs.
`notification_id(decision_id, recipient_id, kind)` returns the full SHA-256 of
the pipe-delimited identity tuple; the engine uses it to prevent duplicate
notifications.

## Propagation-condition extension point

`PropagationCondition(edge, decision)` receives a `PropagationEdge` in
prerequisite-to-dependent direction. The evaluator normalizes to `TRUE`,
`FALSE`, or `UNKNOWN`; invalid return values and evaluator exceptions are
treated as Unknown. The default is unconditional True, so existing
`discover_impact(org, root_work_id)` callers retain their behavior. False edges
do not propagate. Unknown edges do not propagate and produce warning issues
containing the edge and decision reference. When an evaluator is configured on
`RippleEngine`, any unknown edge holds that decision's action notifications
for review. No conditional rule is enabled for the supplied workbook.

## Policy ambiguities A1–A5

These are recorded implementation choices from the supplied B1 context, not
new workbook rules:

- **A1 — Decider owns affected work:** default `notify_decider_if_owner=True`
  follows the literal distinct-owner rule. Set it false to suppress that
  recipient.
- **A2 — Closed root:** the root remains in impact and can lead to downstream
  open work. Its owner is not notified for a closed item by default;
  `closed_item_notifies_owner=False` controls that exception.
- **A3 — Safe action context:** redacted messages retain only permitted
  recipient-owned item references and generic guidance, with decision fields
  omitted.
- **A4 — Reversal recipients:** corrections are planned for recipients with
  stored original action notifications and reuse those notifications' work IDs,
  including actions not yet acknowledged.
- **A5 — Reversal visibility:** correction content is built using the reversal
  decision's visibility. These policies are implemented as documented; the
  core does not infer additional exceptions.

## Known limitations and tests

The core depends on the B2-owned `app.schemas` types. Workbook loading also
requires pandas and an Excel reader supported by pandas. Those shared runtime
dependencies are not declared by B1 in this checkout. The standalone tests use
pytest; the ingestion tests additionally require pandas and an Excel writer.
From the `backend/` directory, run:

```bash
python -m pytest -q
python -m pytest --cov=app.core --cov-report=term-missing
```

The core intentionally does not persist revision plans, process API requests,
or implement B3's independent evaluation oracle. In this checkout, B2's
`app.schemas` and the Python test/runtime dependencies may be absent; report
those as environment limitations rather than treating unrun checks as passes.

For the complete interface catalog, setup guidance, role boundaries, and
integration checklist, see [the B1 integration guide](../../../docs/B1_INTEGRATION_GUIDE.md),
[API reference](../../../docs/B1_API_REFERENCE.md),
[environment setup](../../../docs/B1_ENVIRONMENT_SETUP.md), and
[integration checklist](../../../docs/B1_INTEGRATION_CHECKLIST.md).
