"""R5 as a PURE function (owner B1). B2 persists the plan; engine.py shows the same logic in memory.
Plan = which existing action notifications change status, and which correction notifications to create."""
from __future__ import annotations
from dataclasses import dataclass, field
from ..schemas import ImpactItem
from .reconcile import reconcile_status


@dataclass
class NotifLite:
    notification_id: str
    recipient_id: str
    status: str
    work_ids: list[str]
    kind: str = "action"


@dataclass
class ReversalPlan:
    status_updates: list[tuple[str, str, str]] = field(default_factory=list)       # (notification_id, from, to)
    corrections: list[tuple[str, list[ImpactItem], str]] = field(default_factory=list)  # (recipient_id, their items, supersedes notification_id)
    review_reason: str | None = None            # set => nothing to reconcile, put in review queue


def plan_reversal(
    target_status: str | None,
    target_impact: list[ImpactItem],
    target_notifications: list[NotifLite],
    target_is_reversal: bool = False,
) -> ReversalPlan:
    """Plan R5 using stored scope; invalid targets require review, never guesses.

    ``target_is_reversal`` is an optional lifecycle hint for callers that know the
    target itself reverses another decision. Reversing reversals is not defined by
    R5, so it is routed to human review.
    """
    if target_is_reversal:
        return ReversalPlan(review_reason="target is itself a reversal; reversal-of-reversal requires review")
    if target_status != "Approved":
        return ReversalPlan(review_reason=f"target missing or not an approved decision (status={target_status})")
    plan = ReversalPlan()
    for n in sorted((x for x in target_notifications if x.kind == "action"), key=lambda x: x.notification_id):
        new = reconcile_status(n.status)
        if new != n.status:
            plan.status_updates.append((n.notification_id, n.status, new))
        item_ids = set(n.work_ids)
        items = [i for i in sorted(target_impact, key=lambda x: (x.depth, x.work_id)) if i.work_id in item_ids]
        if item_ids - {i.work_id for i in items}:
            return ReversalPlan(review_reason=f"stored impact scope is incomplete for notification {n.notification_id}")
        plan.corrections.append((n.recipient_id, items, n.notification_id))
    return plan
