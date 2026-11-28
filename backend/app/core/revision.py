"""Deterministic recipient-scope comparison for Revised decisions."""
from __future__ import annotations
from dataclasses import dataclass, field
from ..schemas import ImpactItem


@dataclass
class RevisionPlan:
    """Recipient operations required to reconcile old and revised scopes.

    Each list contains recipient IDs, ordered lexicographically. ``update``
    means that recipient remains eligible but their work-item set changed.
    """

    keep: list[str] = field(default_factory=list)       # same recipient and eligible item set
    update: list[str] = field(default_factory=list)     # same recipient, changed eligible item set
    withdraw: list[str] = field(default_factory=list)   # previously eligible, now unaffected
    add: list[str] = field(default_factory=list)        # newly eligible in the revised scope


def plan_revision(old_impact: list[ImpactItem], new_impact: list[ImpactItem]) -> RevisionPlan:
    """Compare recipient-level eligible work sets between impact snapshots.

    Impact traversal may include closed work, but only Open items explicitly
    marked ``notify_owner`` participate in recipient scopes. Sets de-duplicate
    repeated work IDs; sorting the final buckets makes the plan deterministic.
    """
    def recipient_items(impact: list[ImpactItem]) -> dict[str, set[str]]:
        grouped: dict[str, set[str]] = {}
        for item in impact:
            if item.work_status == "Open" and item.notify_owner:
                grouped.setdefault(item.owner_id, set()).add(item.work_id)
        return grouped

    old = recipient_items(old_impact)
    new = recipient_items(new_impact)
    old_recipients, new_recipients = set(old), set(new)
    shared = old_recipients & new_recipients
    return RevisionPlan(
        keep=sorted(owner for owner in shared if old[owner] == new[owner]),
        update=sorted(owner for owner in shared if old[owner] != new[owner]),
        withdraw=sorted(old_recipients - new_recipients),
        add=sorted(new_recipients - old_recipients),
    )
