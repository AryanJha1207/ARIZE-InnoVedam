# B1 Core Rules Engine and Data Integrity — Integration Guide

This guide documents the B1 source currently present in this checkout. It separates
verified implementation from project-specification expectations and future
integration work. B1 is a Python library and in-memory reference engine; it is
not an HTTP service and it does not deliver notifications.

Related references: [B1 API reference](B1_API_REFERENCE.md),
[environment setup](B1_ENVIRONMENT_SETUP.md),
[integration checklist](B1_INTEGRATION_CHECKLIST.md), and the
[internal core README](../backend/app/core/README.md).

## 1. Module overview

B1 owns deterministic decision-impact rules and organization-data validation.
Given canonical organization data and decision dictionaries, it can compute
impact, select recipients, render recipient-safe content, plan reversals and
revisions, and run decisions in memory. It does not interpret free text, call an
LLM, store records durably, expose HTTP endpoints, authenticate users, or send
messages.

The intended workflow is: an upstream component supplies structured decision
fields; B1 gates processing by status, traverses the dependency graph, groups
eligible items by owner, and builds content; an integrating service is expected
to persist and deliver the result. Reversal planning requires the original
impact and action notification history to be retained by that service.

| Responsibility | B1 ownership | Description |
|---|---|---|
| Organization data ingestion | Implemented | `Org.load` reads workbook sheets into canonical indexes and retained source rows. |
| Data validation | Implemented | `validate_org` returns blocking/warning `Issue` records. |
| Impact discovery | Implemented | Deterministic BFS, root included, prerequisite → dependent. |
| Dependency traversal | Implemented | Follows `requires`; closed nodes remain traversable; cycle-safe. |
| Recipient selection | Implemented | Groups eligible open work by distinct owner, with two `PolicyConfig` switches. |
| Notification content generation | Implemented | Builds contract-shaped content using B2-owned `app.schemas` types. |
| Visibility and redaction | Implemented | Decision and item-level clearance checks are applied in `build_content`. |
| Reversal planning | Implemented | Pure plan plus in-memory engine reconciliation from stored scope. |
| Lifecycle transition validation | Partially implemented | `can_transition` checks transitions; durable action APIs, actor authorization, and transition logging are outside B1. |
| Revision planning | Implemented as a plan | Classifies recipient sets; the engine does not execute revisions or generate revision notifications. |
| Audit/event generation | Implemented in memory | `RippleEngine` appends deterministic event dictionaries; no durable audit store exists. |

The project role specification describes B2 as persistence/API owner, B3 as
interpretation/evaluation owner, and F1/F2 as frontend owners. Those codebases
are not present in this checkout, so no cross-role integration is claimed.

## 2. Project structure

```text
backend/
  app/
    core/
      __init__.py       public core exports
      README.md         B1 architecture and policy notes
      clearance.py      clearance rank and access comparison
      columns.py        workbook-to-canonical column mapping
      conditions.py     optional propagation-condition hook
      identity.py       deterministic notification ID
      impact.py         impact discovery and exclusions
      ingest.py         Org loading and validation
      lifecycle.py      approval gate and action transitions
      policy.py         recipients, content, and redaction
      reconcile.py      reversal status mapping
      reversal.py       pure reversal planner and data types
      revision.py       recipient-scope revision planner
    engine.py           in-memory decision/reversal orchestration
  tests/
    test_core_conditions.py
    test_core_engine.py
    test_core_impact.py
    test_core_ingest.py
    test_core_lifecycle.py
    test_core_policy.py
    test_core_revision.py
    test_engine.py
data/
  PS02_Ripple_Effect.xlsx  read-only reference workbook
docs/
  B1_API_REFERENCE.md
  B1_ENVIRONMENT_SETUP.md
  B1_INTEGRATION_CHECKLIST.md
  B1_INTEGRATION_GUIDE.md
```

`backend/app/schemas.py`, API routes, persistence modules, contracts, and
frontend files are **absent** from this checkout. B1 imports `Issue`,
`ImpactItem`, `ExcludedItem`, `ItemRef`, and `NotificationContent` from
`app.schemas`; those frozen domain types are documented in the supplied B1
specification as B2-owned. Treat their field details below as specification
contract details, not a locally verified schema implementation.

## 3. Environment setup

The supplied B1 specification names Python 3.11. Source syntax requires Python
3.10 or newer; use Python 3.11 to match the project specification. B1 does not
require Node.js. No `requirements.txt`, `pyproject.toml`, `setup.cfg`, pytest
configuration, `.env`, or `.env.example` exists in this checkout, so there are
no repository-pinned dependency versions or project install command.

The source imports `pandas` when importing the core. Workbook loading needs
pandas plus an Excel reader (the supplied stack names `openpyxl`). Tests use
pytest; workbook test helpers use pandas' Excel writer. Coverage requires
`pytest-cov`. The schema package is not present, so installing packages alone
does not make this checkout independently importable: obtain the matching
B2-owned `backend/app/schemas.py` before running the complete suite. The
specification calls for Pydantic v2 schemas. The commands below use unpinned
package names because this repository has no lock or dependency manifest; they
are setup guidance, not a verified project lockfile.

```bash
cd backend
python3.11 -m venv .venv
source .venv/bin/activate                 # macOS/Linux
# Windows PowerShell: .venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install pandas openpyxl "pydantic>=2" pytest pytest-cov
```

Once the schema module and dependencies are available, from `backend/`:

```bash
python -m pytest -q
python -m pytest --cov=app.core --cov-report=term-missing
```

There is no shipped command-line demonstration. The library example in
[Quick start](#18-quick-start) is the supported current execution path.

## 4. Environment variables and configuration

No B1 code reads environment variables, `.env` files, or external-service
credentials. No `.env` file is needed for standalone B1 logic. Do not create or
commit secrets for B1.

| Setting | Kind | Default | Effect |
|---|---|---|---|
| `PolicyConfig.closed_item_notifies_owner` | Python dataclass bool | `False` | When true, closed impact items can be grouped under their owners. |
| `PolicyConfig.notify_decider_if_owner` | Python dataclass bool | `True` | When false, suppresses the decider if they own eligible affected work. |
| `RippleEngine.propagation_condition` | Optional callable constructor argument | `None` | When absent, uses the existing unconditional discovery path. When supplied, Unknown edges place the decision in review and hold actions. |
| `Org.load(..., source_mapping=...)` | Optional mapping argument | `WORKBOOK_COLUMN_MAP` | Allows source-header remapping to canonical names. |

These are code-level runtime arguments, not environment variables. The engine
has no configurable logging level, database URL, API key, or external service.

## 5. Public API summary

Public imports are exported from `app.core`. Exact signatures and data shapes
are in [B1_API_REFERENCE.md](B1_API_REFERENCE.md). The principal imports are:

```python
from app.core import (
    Org, validate_org, discover_impact, excluded_items,
    PolicyConfig, select_recipients, build_content, can_view,
    plan_reversal, plan_revision, can_transition,
)
from app.engine import RippleEngine
```

The core functions are deterministic for the same inputs, except that an
application-provided condition callable is responsible for its own
determinism. Most core functions are pure. `Org.load` reads input but does not
write the source workbook. `RippleEngine` intentionally mutates its own
in-memory decision, notification, and audit dictionaries.

## 6. Input data

### Workbook and canonical rows

The read-only workbook is `data/PS02_Ripple_Effect.xlsx` (XLSX). It contains
Readme, Employees, Work_Items, Dependencies, Decisions, and Rules sheets.
`Org.load` requires Employees, Work_Items, Dependencies, and Decisions; it
does not load Readme or Rules into `Org`. A direct XML inspection of this
workbook found 30 employee rows, 120 work-item rows, 132 dependency rows, and
60 decision rows. The Decisions sheet has 54 Approved and 6 Draft rows. Those
are workbook observations, not calculations from `RippleEngine`.

All source header mappings currently live in `core/columns.py`:

| Sheet | Required fields and canonical names | Optional field |
|---|---|---|
| Employees | `employee_id`, `team`, `role`, `clearance` | `manager_id` |
| Work_Items | `work_id`, `program_id`, `deliverable`, `owner_id`, `team`, `status`, `due_date`, `visibility` | None |
| Dependencies | `dependent_work_id`, `prerequisite_work_id`, `relationship` | None |
| Decisions | `decision_id`, `timestamp`, `program_id`, `root_work_id`, `decider_id`, `decision_type`, `status`, `visibility`, `decision_text` | `reverses_id` |

The default source header is identical to the canonical field name. A caller
may pass a sheet-to-source-header mapping to `Org.load`; internal consumers
continue to receive canonical dictionaries.

| Entity | Canonical fields / type | Constraints and handling |
|---|---|---|
| Employee | `employee_id: str`, `team: str`, `role: str`, `manager_id: str \| None`, `clearance: str` | IDs must be nonblank strings; clearance must be in `CLEARANCE_RANK`; unknown manager is warning. |
| Work item | `work_id: str`, `program_id: str`, `deliverable: str`, `owner_id: str`, `team: str`, `status: str`, `due_date: str/date`, `visibility: str` | Status `Open` or `Closed`; due date parsed as ISO date or datetime; owner must exist; visibility must be known. |
| Dependency | `dependent_work_id: str`, `prerequisite_work_id: str`, `relationship: str` | Only `requires` enters graph. Every edge is oriented prerequisite → dependent for impact. |
| Decision | `decision_id: str`, `timestamp: str/date/datetime`, `program_id: str`, `root_work_id: str`, `decider_id: str`, `decision_type: str`, `status: str`, `visibility: str`, `reverses_id: str \| None`, `decision_text: str` | Types: Budget revision, Reschedule, Cancel, Suspend, Scope change, Reverse, Other. Statuses: Draft, Approved, Revised, Reversed. |

`Org` contains dictionaries `employees`, `work`, and `succ`, a list `decisions`,
optional `raw_edges`, retained row lists `employee_rows`, `work_rows`,
`dependency_rows`, `decision_rows`, and `ingest_issues`. It has no separate
Program entity. Notifications and audit events are generated in memory by the
engine; they are not workbook input entities.

`Org.load` accepts a filesystem string/path-like value, bytes/bytearray/memoryview,
or a binary stream. A stream is read into bytes (and rewound first if seekable).
Blank/NaN values are normalized to `None` by `columns.normalize_cell`. Loading
does not modify the workbook. Duplicate employee/work/decision IDs add blocking
ingest issues before building indexes; the first usable row backs the index,
while all canonical rows remain available for validation. Duplicate dependency
edges are deduplicated in adjacency but retained for a `duplicate_dependency`
issue. Unsupported relationships and dangling edges are retained in source rows
but omitted from adjacency and reported by `validate_org`.

## 7. Implemented business rules

### Decision processing

`approval_gate` accepts only `status == "Approved"`. A Draft is stored in the
engine record, logs `decision_received` and `held_no_action`, and yields no
impact or notification. The engine's per-decision replay guard returns no new
notifications when the same decision ID and processed status are submitted
again. `Revised` and `Reversed` are not ordinary approval statuses; the engine
does not implement a revision execution flow. An Approved decision with a
truthy `reverses_id` enters reversal handling.

### Impact discovery

The loader converts workbook dependency rows where `dependent_work_id` requires
`prerequisite_work_id` into `succ[prerequisite] -> dependent`. Discovery is BFS
from the root, includes depth zero root, follows transitive dependents, does not
traverse backward, and uses a visited set. Output sorts by `(depth, work_id)`;
neighbor exploration sorts work IDs. Each result has `work_id`, `depth`, `kind`,
`via_work_id`, `path`, `owner_id`, `work_status`, `notify_owner`, and `reason`.
Closed items remain in the traversal but have `notify_owner=False`.

```text
Root -> A -> C
  \-> B
```

For this synthetic shape rooted at `Root`, all four nodes are in impact; A, B,
and C are reached only by following edges in the prerequisite-to-dependent
direction. A node with no path from the root is not in impact. `excluded_items`
returns unreached work items in the same program with reason
`no dependency path from root (R2)`.

### Recipients and content

`select_recipients` groups items by distinct owner and deduplicates a repeated
work ID per owner. By default only Open items with `notify_owner=True` are
eligible; closed items are pass-through. The decider is not specially removed:
`notify_decider_if_owner=True` means the decider receives a notification if
they own eligible work. `closed_item_notifies_owner` defaults false. The
function returns a sorted dictionary of recipient ID to sorted `ImpactItem`
list.

`build_content` creates one recipient's `NotificationContent`. Only items
owned by that employee and visible at their clearance enter `your_items`. If
the employee cannot view decision visibility, or any supplied item is omitted
by ownership/visibility filtering, the content is redacted. Redacted output
omits decision type/text/decider and uses `safe_context` plus a generic message.
Full content contains decision type/text/decider and the recipient's permitted
item references. `can_view` is rank comparison; unknown values fail closed.

### Reversal

The engine looks up `decision["reverses_id"]` in its prior in-memory decision
records. It passes the target's stored impact, target status, and original
action notifications to `plan_reversal`; impact is not recomputed. The planner
returns `ReversalPlan.status_updates`, tuples `(notification_id, old_status,
new_status)`, and `corrections`, tuples `(recipient_id, that recipient's
ImpactItem list, superseded_notification_id)`. Pending becomes Withdrawn;
Acknowledged, InProgress, Completed, and Blocked become ReviewRequired.
Already terminal statuses remain unchanged. A correction is planned for every
target action notification, even if it was not acknowledged. Missing/ineligible
targets, reversal-of-reversal, or incomplete stored item scope produces a
`review_reason`; no correction is created in that case.

The engine appends status to each original notification's `history`, updates
timestamps, marks the target engine record state Reversed, then creates a
correction with `supersedes_id` and the original action's `work_ids`. Replaying
the same processed decision status is a no-op. All this state is in memory;
external persistence must transactionally preserve the equivalent history.

### Lifecycle transitions

`ACTION_TRANSITIONS` and `can_transition(frm, to)` implement:

| From | Allowed transitions |
|---|---|
| Pending | Acknowledged, Blocked |
| Acknowledged | InProgress, Blocked |
| InProgress | Completed, Blocked |
| Blocked | InProgress |
| Completed | None |
| Withdrawn | None |
| ReviewRequired | None |

The core validates transitions only. It does not check acting-user ownership,
record notes, persist actions, or expose a transition endpoint.

### Revision planning

`plan_revision(old_impact, new_impact)` builds recipient-to-work-ID sets using
only Open items whose `notify_owner` is true. Same recipient/same set => KEEP;
same recipient/different set => UPDATE; old-only => WITHDRAW; new-only => ADD.
The returned `RevisionPlan` has four sorted `list[str]` fields: `keep`,
`update`, `withdraw`, `add`. It identifies which recipients changed, not a
per-item add/remove delta, and does not send revision notifications or modify
the engine. A persistence/API integration must retain the old scope and decide
how to apply the returned classification.

### Conditional propagation

`PropagationCondition` is a callable `(edge, decision)`. `PropagationEdge`
fields are `prerequisite_work_id`, `dependent_work_id`, and `relationship`
(default `requires`). Results normalize to `PropagationOutcome.TRUE`, `.FALSE`,
or `.UNKNOWN`; evaluator exceptions and unsupported results become Unknown.
True continues BFS; False skips that edge; Unknown skips and adds a warning
`Issue` (`propagation_condition_unknown`) with edge and decision references. If
an evaluator is configured in `RippleEngine`, any Unknown issue holds all action
notifications for that decision. The reference workbook has no condition
column, so its default behavior remains unconditional. `discover_impact` keeps
its two-argument signature and `list[ImpactItem]` return.

## 8. Integration data contracts and boundaries

The actual input to B1 is canonical Python dictionaries and B1's `Org`; there
is no HTTP request model in this checkout. The supplied frozen schema
specification names the following decision fields:

| Field | Type | Required to process Approved decision | Meaning |
|---|---|---:|---|
| `decision_id` | `str` | Yes | Stable decision identity. |
| `timestamp` | `str` | Used for ordering and output timestamps | ISO timestamp; naive timestamps are treated as Asia/Kolkata by engine ordering. |
| `program_id` | `str` | Validation | Program context; root program must match. |
| `root_work_id` | `str` | Yes | Impact traversal root. |
| `decider_id` | `str` | Content and optional owner filter | Employee who made the decision. |
| `decision_type` | string enum | Content/validation | Type of decision. |
| `status` | string enum | Yes | Approval gate. |
| `visibility` | clearance enum | Content/validation | Decision visibility. |
| `reverses_id` | `str \| None` | For reversal | Target decision identity. |
| `decision_text` | `str` | Content/validation | Decision text, hidden in redacted content. |

The engine directly stores `ImpactItem.model_dump()` and `Issue.model_dump()` in
its records and creates dictionary notifications with fields:
`notification_id`, `decision_id`, `recipient_id`, `kind`, `work_ids`, `status`,
`supersedes_id`, `content`, `history`, `created_at`, and `updated_at`. The
reference schema defines `NotificationContent` fields `redacted`, `your_items`,
optional `decision_type`, `decision_text`, `decider_id`, optional `safe_context`,
and `message`. It defines `ItemRef` as `work_id`, `deliverable`, `program_id`,
`due_date`. Because `schemas.py` is absent, the local runtime shapes cannot be
checked here.

`RippleEngine` audit entries are dictionaries `{seq, ts, decision_id, event,
actor, detail}`. B1 emits `decision_received`, `held_no_action`, `approved`,
`impact_computed`, `notification_created`, `action_reconciled`,
`reversal_needs_review`, and (for configured Unknown conditions)
`propagation_needs_review`. Actor is currently `None`; B1 does not generate
`interpretation_validated`, user action transitions, or resolved review events.

**Implemented B1 interfaces** are Python callables and data classes. **Proposed
integration contract**: B2 should translate its frozen schema objects to the
canonical dict/Org input, call B1 functions, persist all relevant impact,
notification, history, and audit information, and perform viewer-specific
response filtering. That persistence behavior is not implemented here. B1
does not specify an endpoint or transport.

## 9. Notification contract

The in-memory engine creates action and correction notification dictionaries.
It generates content but does not deliver email, push, or in-app messages.

| Field | Runtime value/type | Notes |
|---|---|---|
| `notification_id` | SHA-256 hex string | `sha256(f"{decision_id}\|{recipient_id}\|{kind}")`. |
| `decision_id` | string | Decision creating the notification. |
| `recipient_id` | string | One employee owner per notification. |
| `kind` | `action` or `correction` | Revision notification kind is not implemented. |
| `work_ids` | list of strings | Recipient's eligible action items; correction reuses original action IDs. |
| `status` | string | Starts as `Pending`. |
| `supersedes_id` | string or `None` | For a correction, the original action notification ID. |
| `content` | serialized `NotificationContent` dict | Already filtered/redacted by B1. |
| `history` | list of strings | Starts with `Pending`; reversal appends resulting status on original. |
| `created_at`, `updated_at` | string | Taken from decision timestamp. |

The ID is deterministic but not a separate persisted idempotency-key field. The
engine checks its `notifications` map before creating an ID already present.
Action and correction IDs differ by `kind`. Redaction is represented by
`content.redacted`. There are no revision notifications, notification delivery
attempts, or external provider IDs in B1.

## 10. Reversal/revision integration examples

The examples below are in-memory B1 usage, not persistence transactions.

```python
from app.core import Org, PolicyConfig, validate_org
from app.engine import RippleEngine

org = Org.load("data/PS02_Ripple_Effect.xlsx")
issues = validate_org(org)
if any(issue.severity == "blocking" for issue in issues):
    raise ValueError("organization data has blocking issues")
engine = RippleEngine(org, cfg=PolicyConfig())

# Newly approved structured decision: process creates action notifications.
created = engine.process(org.decisions[0])

# Draft: process records held status and creates no notifications.
draft = next(row for row in org.decisions if row["status"] == "Draft")
assert engine.process(draft) == []

# Reversal: run after target decision in timestamp order; uses stored target scope.
engine.run_all()
corrections = [n for n in engine.notifications.values() if n["kind"] == "correction"]

# Repeated same decision/status: the engine returns no new notifications.
engine.process(org.decisions[0])

# Revision is a pure planner; integration retains both impact snapshots.
from app.core import plan_revision
revision_plan = plan_revision(old_impact, revised_impact)
```

For independent deterministic runs, create a fresh engine. To support future
reversals, persistence must retain the target's decision status, complete impact
items, action notification recipients/work IDs/status/history, notification
IDs, and decision linkage. To support revisions, it must retain both previous
and recomputed impact scopes and consume `RevisionPlan`. B1 neither persists
nor delivers these results.

## 11. Error handling and data integrity

| Condition | Detection/result | Type and suggested handling |
|---|---|---|
| Unreadable workbook | `Org.load` wraps Excel reader errors as `ValueError("unable to read workbook: ...")`. | Reject upload and preserve diagnostic. |
| Unsupported source object | `_workbook_source` raises `TypeError`. Text streams raise `TypeError`. | Require path-like or binary workbook input. |
| Missing required sheet | `Org.load` raises `ValueError` listing absent sheets. | Reject workbook. |
| Missing required header | Ingest issue `missing_column`, blocking. Optional manager/reverses columns may be absent. | Fix source mapping or workbook. |
| Duplicate employee/work/decision ID | Blocking issue; first index row used, all rows retained. | Do not treat Org as valid; resolve duplicates. |
| Duplicate dependency | Blocking validation issue; traversal adjacency deduplicated. | Resolve duplicate source edge. |
| Unknown/missing edge endpoint | `missing_dependent` / `missing_prerequisite`, blocking; not inserted into graph. | Correct the source reference. |
| Unsupported edge relationship | `unsupported_relationship`, blocking; not traversed. | Only `requires` is currently supported. |
| Self-edge/cycle | `self_dependency` blocking; `cycle_detected` warning for cyclic components. | Repair self-edge; cycle traversal itself is safe. |
| Invalid clearance/visibility | `bad_clearance`, `bad_visibility`, `bad_decision_visibility`, blocking. Runtime access comparison fails closed. | Correct values; do not bypass access checks. |
| Invalid status/type/date/time | `bad_status`, `bad_decision_status`, `bad_decision_type`, `bad_due_date`, `invalid_timestamp`, blocking. | Correct canonical source values. |
| Missing owner/root/decider/program/text | Corresponding `missing_*` or `root_program_mismatch`, blocking. | Correct organization references. |
| Invalid reversal reference/chronology | `missing_reversal_target`, `reversal_type_mismatch`, `reversal_target_not_earlier`, `ineligible_reversal_target`, blocking. | Correct target or do not process. |
| Missing impact root at call time | `discover_impact` raises `KeyError(root)`. | Validate root before discovery. |
| Unknown propagation condition | Warning `Issue`; edge not followed; configured engine holds notifications. | Route the decision to review. |
| Invalid reversal plan target/scope | `ReversalPlan.review_reason`; no planned updates/corrections. | Human review; do not guess. |

Validation returns issues; it does not itself prevent callers from using the
`Org`. Callers should gate processing on blocking severity. The engine assumes
valid input; several missing fields on Approved decisions can raise `KeyError`.
`validate_org` currently checks required fields and listed references, but does
not implement all possible domain semantics or repair malformed rows.

## 12. Determinism, idempotency, and performance

Impact discovery is `O(V + E)` for reachable nodes and edges, excluding sorting;
sorting adjacent nodes adds per-node sort costs. It uses a queue and visited
map. Recipient grouping, plans, and notification IDs are deterministic. The
engine sorts decisions by normalized timestamp then decision ID; invalid
timestamps are sorted after valid ones by their string value. A fresh engine
with equal inputs should produce equal in-memory outputs.

`process` is idempotent for a previously processed decision ID/status in the
same engine instance, and notification IDs guard duplicate creations. This is
not cross-process idempotency because the maps are in memory. Revision and
reversal planners are pure and repeatable. Concurrent calls on one engine have
no synchronization guarantees. The core has no global mutable organization
state; a `RippleEngine` instance itself is mutable and should be isolated per
replay/request unless an integrating service serializes access.

## 13. Testing guide and latest results

Test files cover ingestion/validation, impact traversal, engine processing,
policy/redaction, lifecycle transitions, revisions, and conditions. The impact
tests include seeded random DAG reachability checks. Tests use pytest; workbook
ingestion tests additionally use pandas Excel writer/reader. No test or coverage
configuration is present.

Commands, from `backend/` after installing dependencies and restoring
`app.schemas`:

```bash
python -m pytest -q
python -m pytest tests/test_core_impact.py -q
python -m pytest tests/test_engine.py -q
python -m pytest --cov=app.core --cov-report=term-missing
```

In this documentation run, `python3 -m pytest -q` and the coverage command
could not execute: `pytest` is not installed. The environment also lacks
`pandas` and `pydantic`, and `backend/app/schemas.py` is absent. No current full
suite result or coverage percentage can be claimed. A temporary shim was used
in an earlier task to run the six condition tests; it is not a substitute for
the actual suite.

## 14. Dataset and expected metrics

The workbook path is `data/PS02_Ripple_Effect.xlsx`. Workbook dimensions were
inspected without changing the file. Verified row counts are Employees 30,
Work_Items 120, Dependencies 132, Decisions 60; the workbook also has Readme
and Rules sheets. The Decisions sheet contains 54 Approved and 6 Draft rows.

| Metric | Reference | Current execution result |
|---|---:|---|
| Approved decisions | 54 | Not rerun; workbook contains 54. |
| Draft decisions | 6 | Not rerun; workbook contains 6. |
| Original action notifications | 202 | Not verified in this documentation run. |
| Original redacted notifications | 28 | Not verified in this documentation run. |
| Withdrawn notifications | 19 | Not verified in this documentation run. |
| Correction notifications | 19 | Not verified in this documentation run. |
| Redacted correction notifications | 5 | Not verified in this documentation run. |
| Total redacted messages | 33 | Not verified in this documentation run. |
| Audit events | 335 | Not verified in this documentation run. A prior B1 audit recorded 389; see below. |

A prior audit in this thread recorded 389 audit events, 54 above the expected
335; the discrepancy corresponds to one `approved` event for each of 54
approved decisions. The B1 specification lists `approved` as an audit event,
while the expected metric conflicts with including those events. This
documentation does not change engine behavior or claim that the dataset golden
regression currently passes. A fresh run requires the missing dependencies and
schemas, followed by reconciliation of the event-count expectation with the
contract owner.

## 15. Role-specific integration notes

These notes use the role boundaries described by the supplied B1 specification;
they are not evidence that teammate code exists or that integration was tested.

### B2 — persistence and API

B1 exposes `Org`, validation, impact, recipient/content policies, lifecycle
helpers, reversal/revision plans, notification identity, and the in-memory
engine. B2 is expected by the specification to own schemas, persistence, and
HTTP services. The local schema module is absent. Confirm exact Pydantic field
serialization, issue severity handling, transaction boundaries, API filtering,
and event counts when B2 code is available. Do not duplicate B1 rules in
service code; consume the core outputs and persist them consistently.

### B3 — interpretation and evaluation

The specification assigns interpretation and benchmark/evaluation modules to
B3. B1 accepts structured decision fields and does not parse decision text or
provide an evaluation oracle. B3 should supply structured fields after its own
interpretation and keep an independent oracle; do not import B1 implementation
as the oracle. Verify decision-field names and deterministic replay behavior
against B3's actual code when available.

### F1 — shared frontend/API client

The project specification assigns shared frontend types, routing, and API
client responsibilities to F1. B1 provides no TypeScript types or endpoints.
Use the frozen shared schema/API contract when it is present; preserve impact
fields (`depth`, `kind`, `via_work_id`, `path`, `notify_owner`, `reason`),
notification content redaction, and notification status. Do not call B1
directly from a browser.

### F2 — impact explorer and action centre

The specification assigns impact and action views to F2. B1 exposes graph
direction, paths/reasons, excluded-item reason, recipients, and notification
content/status through Python core outputs and engine dictionaries. F2 should
consume the API contract supplied by B2/F1, not access these Python modules
directly. Confirm viewer-filtered payloads and transition availability after
the other role implementations exist.

## 16. Limitations and pending decisions

| Status | Item |
|---|---|
| Implemented | Deterministic core rules, data validation, in-memory processing, revision classification, and optional propagation conditions. |
| Partially implemented | Lifecycle checks exist, but durable state transitions, authorization, and action logging are outside B1. |
| Not implemented | Revision execution/correction notifications; durable persistence; HTTP endpoints; notification delivery; user authentication; LLM interpretation; benchmark oracle. |
| Pending integration | `app.schemas`, B2 database/API, B3 interpretation/independent oracle, F1/F2 API consumers are absent. |
| Requires confirmation | The 335 audit-event baseline conflicts with recording 54 `approved` events; prior run recorded 389. |
| Environment limitation | No dependency manifest, no pytest/pandas/pydantic in current runtime, and no local `app.schemas`. |

Policy notes A1–A5 and the implemented switches are recorded in
[core README](../backend/app/core/README.md). Do not infer extra rules for
unknown visibility, revision notification behavior, or invalid records beyond
the fail-closed/default behaviors described here.

## 17. Integration checklist

See [B1_INTEGRATION_CHECKLIST.md](B1_INTEGRATION_CHECKLIST.md) for an actionable
checklist. At minimum, confirm environment compatibility, schema field mapping,
IDs and enums, visibility behavior, persistence of complete impact/history,
idempotency, error handling, and golden regression results before end-to-end
integration.

## 18. Quick start

Once B2's schema file and runtime dependencies are available, from repository
root:

```bash
cd backend
python -m pip install pandas openpyxl "pydantic>=2" pytest pytest-cov
python - <<'PY'
from app.core import Org, PolicyConfig, build_content, discover_impact, select_recipients, validate_org
from app.engine import RippleEngine

org = Org.load("../data/PS02_Ripple_Effect.xlsx")
issues = validate_org(org)
blocking = [issue for issue in issues if issue.severity == "blocking"]
if blocking:
    raise ValueError(blocking)

decision = next(item for item in org.decisions if item["status"] == "Approved")
impact = discover_impact(org, decision["root_work_id"])
recipients = select_recipients(org, decision, impact, PolicyConfig())
for employee_id, items in recipients.items():
    content = build_content(org, decision, employee_id, items)
    print(employee_id, content.model_dump())

engine = RippleEngine(org).run_all()
print("notifications:", len(engine.notifications), "audit:", len(engine.audit))
PY
python -m pytest -q
```

This example is not executable in the current checkout until `app.schemas` and
the listed packages are available. It does not send or persist notifications.
