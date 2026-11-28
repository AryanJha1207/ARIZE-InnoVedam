# B1 API Reference

The current import root is `app.core`; run Python with `backend/` as the working
directory or on `PYTHONPATH`. B1 uses domain models from `app.schemas`, which is
B2-owned and absent in this checkout. Schema field descriptions marked
“specification” follow the supplied frozen B1 contract and are not verified
against a local `schemas.py`.

## Organization and validation

### `Org`

Import: `from app.core import Org`

```python
from dataclasses import dataclass, field

@dataclass
class Org:
    employees: dict
    work: dict
    succ: dict
    decisions: list
    raw_edges: list | None = None
    employee_rows: list[dict] = field(default_factory=list)
    work_rows: list[dict] = field(default_factory=list)
    dependency_rows: list[dict] = field(default_factory=list)
    decision_rows: list[dict] = field(default_factory=list)
    ingest_issues: list[Issue] = field(default_factory=list)
```

Canonical indexes are runtime dictionaries/lists. `succ` direction is
prerequisite work ID to dependent work IDs.

### `Org.load`

```python
Org.load(
    xlsx: str | PathLike[str] | bytes | bytearray | memoryview | BinaryIO,
    source_mapping: Mapping[str, Mapping[str, str]] = WORKBOOK_COLUMN_MAP,
) -> Org
```

Reads required workbook sheets Employees, Work_Items, Dependencies, Decisions.
Input supports a path, bytes-like value, or binary stream. It does not modify
the workbook. Raises `ValueError` for Excel reader errors or missing sheets and
`TypeError` for unsupported inputs/text streams. Requires pandas and a pandas
Excel reader. Duplicate source rows remain in row lists while usable indexes
use the first ID row. It is deterministic for the same workbook and mapping.

### `validate_org`

```python
validate_org(org: Org) -> list[Issue]
```

Returns issue models (`severity`, `code`, `message`, optional `ref`) without
mutating `org`. Severity is `blocking` or `warning` per supplied frozen
specification. Important issue codes are listed in the main guide. Validation
does not automatically prevent calling other functions; callers should reject
or review blocking issues.

## Impact

### `discover_impact`

```python
discover_impact(org: Org, root: str) -> list[ImpactItem]
```

Uses prerequisite → dependent breadth-first traversal, including the root and
closed nodes. Output order is `(depth, work_id)`. Raises `KeyError` when root
does not exist. Supplied contract fields for `ImpactItem`: `work_id`, `depth`,
`kind`, `via_work_id`, `path`, `owner_id`, `work_status`, `notify_owner`,
`reason`. Safe to repeat for unchanged input.

### `excluded_items`

```python
excluded_items(org: Org, root: str, impact: list[ImpactItem]) -> list[ExcludedItem]
```

Returns same-program nodes absent from impact, sorted by work ID, with reason
`no dependency path from root (R2)`. Root lookup can raise `KeyError`. The
specification's `ExcludedItem` fields are `work_id` and `reason`.

### Conditional discovery

```python
discover_impact_conditioned(
    org: Org,
    root: str,
    decision: dict | None = None,
    condition: PropagationCondition | None = None,
) -> ImpactDiscovery
```

`ImpactDiscovery` contains `impact: list[ImpactItem]` and
`review_issues: list[Issue]`. False edges are skipped; Unknown edges are
skipped and recorded. Default evaluator is unconditional. Existing
`discover_impact(org, root)` does not require a condition argument.

`PropagationEdge` is a frozen ordered dataclass with
`prerequisite_work_id: str`, `dependent_work_id: str`, and
`relationship: str = "requires"`. `PropagationOutcome` has `TRUE`, `FALSE`,
`UNKNOWN`. `PropagationCondition` is typed as a callable taking edge and
`Mapping[str, Any] | None`; evaluator results are normalized, and exceptions or
unrecognized return values become Unknown. Public helpers:
`always_propagate(edge, decision=None)`,
`normalize_condition_result(value)`, and
`evaluate_propagation_condition(edge, decision=None, condition=None)`.

## Recipient and visibility policy

### `PolicyConfig`

```python
@dataclass
class PolicyConfig:
    closed_item_notifies_owner: bool = False
    notify_decider_if_owner: bool = True
```

### `select_recipients`

```python
select_recipients(
    org: Org,
    decision: dict,
    impact: list[ImpactItem],
    cfg: PolicyConfig = PolicyConfig(),
) -> dict[str, list[ImpactItem]]
```

Groups eligible items by owner; default eligibility requires open work with
`notify_owner=True`. Closed items may be included only when the config switch
is true. The decider is included if they own eligible work unless the switch is
false. Returns lexically sorted recipient keys and `(depth, work_id)` item
ordering. It does not mutate inputs.

### `build_content`

```python
build_content(
    org: Org,
    decision: dict,
    employee_id: str,
    items: list[ImpactItem],
    kind: str = "action",
) -> NotificationContent
```

Builds one recipient's full or redacted content. It requires employee and work
records in `Org` and decision fields used by policy. Missing keys can raise
`KeyError`. Visibility checks are server-side and item-level. Full content has
the recipient's permitted own `ItemRef`s and decision type/text/decider.
Redacted content omits those decision fields, contains permitted own items and
safe context, and uses generic wording. `NotificationContent` and `ItemRef`
fields are listed in the main guide and the supplied contract.

### Clearance

```python
CLEARANCE_RANK  # dict[str, int] = {"Internal": 0, "Confidential": 1}
can_view(clearance: str, visibility: str) -> bool
```

Unknown/malformed values return false. Known values compare integer rank.

## Lifecycle, reversal, revision, identity

```python
approval_gate(decision: dict) -> bool
can_transition(frm: str, to: str) -> bool
reconcile_status(before: str) -> str
```

Only Approved passes the decision gate. `can_transition` consults
`ACTION_TRANSITIONS`; it does not persist status. `reconcile_status` maps
Pending to Withdrawn and Acknowledged/InProgress/Completed/Blocked to
ReviewRequired; other states are returned unchanged.

```python
@dataclass
class NotifLite:
    notification_id: str
    recipient_id: str
    status: str
    work_ids: list[str]
    kind: str = "action"

@dataclass
class ReversalPlan:
    status_updates: list[tuple[str, str, str]] = field(default_factory=list)
    corrections: list[tuple[str, list[ImpactItem], str]] = field(default_factory=list)
    review_reason: str | None = None

plan_reversal(
    target_status: str | None,
    target_impact: list[ImpactItem],
    target_notifications: list[NotifLite],
    target_is_reversal: bool = False,
) -> ReversalPlan
```

`status_updates` tuples are `(notification_id, before, after)`. `corrections`
tuples are `(recipient_id, scoped_items, superseded_notification_id)`. Invalid
target status, reversal-of-reversal hint, or incomplete stored scope yields
`review_reason`. Pure and deterministic. B2/engine applies the result.

```python
@dataclass
class RevisionPlan:
    keep: list[str] = field(default_factory=list)
    update: list[str] = field(default_factory=list)
    withdraw: list[str] = field(default_factory=list)
    add: list[str] = field(default_factory=list)

plan_revision(old_impact: list[ImpactItem], new_impact: list[ImpactItem]) -> RevisionPlan
```

Only open, notification-eligible items contribute. Sorted recipient IDs are
classified by set equality/difference. This is a classification plan, not an
execution or notification operation.

```python
notification_id(decision_id: str, recipient_id: str, kind: str) -> str
```

Returns lowercase full SHA-256 hex of UTF-8 `decision_id|recipient_id|kind`.

## In-memory engine

Import `from app.engine import RippleEngine`.

```python
RippleEngine(
    org: Org,
    cfg: PolicyConfig = PolicyConfig(),
    propagation_condition: PropagationCondition | None = None,
)
engine.process(decision: dict) -> list[dict]
engine.run_decisions(decisions) -> RippleEngine
engine.run_all() -> RippleEngine
```

Mutable attributes: `decisions` maps IDs to decision/impact/state records;
`notifications` maps deterministic IDs to contract-shaped dictionaries;
`audit` is an ordered list of event dictionaries. Processing the same decision
ID/status twice on one engine returns no newly created notifications. New
engine instances are required for independent replays. `run_decisions` sorts
by timestamp (naive times are treated as Asia/Kolkata) then decision ID.

The engine does not validate the organization automatically, persist state,
enforce user authorization, deliver notifications, or support concurrent
mutation safely. Call `validate_org` and provide complete valid fields first.
