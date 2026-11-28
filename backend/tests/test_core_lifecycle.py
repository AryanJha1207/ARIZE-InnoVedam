from __future__ import annotations

from app.core import NotifLite, RevisionPlan, can_transition, plan_revision, plan_reversal
from app.schemas import ImpactItem


def item(work_id: str, owner: str, depth: int = 1, *, status: str = "Open") -> ImpactItem:
    return ImpactItem(
        work_id=work_id,
        depth=depth,
        kind="direct" if depth == 1 else "indirect",
        via_work_id="W0",
        path=["W0", work_id],
        owner_id=owner,
        work_status=status,
        notify_owner=status == "Open",
        reason="test",
    )


def test_reversal_plans_statuses_and_preserves_original_recipient_scope():
    impact = [item("W1", "E1"), item("W2", "E2", 2)]
    notifications = [
        NotifLite("N2", "E2", "InProgress", ["W2"]),
        NotifLite("N1", "E1", "Pending", ["W1"]),
    ]
    plan = plan_reversal("Approved", impact, notifications)
    assert plan.status_updates == [("N1", "Pending", "Withdrawn"), ("N2", "InProgress", "ReviewRequired")]
    assert [(recipient, [work.work_id for work in items], source) for recipient, items, source in plan.corrections] == [
        ("E1", ["W1"], "N1"), ("E2", ["W2"], "N2")
    ]


def test_invalid_and_reversal_targets_require_review_without_actions():
    for target_status in (None, "Draft", "Reversed"):
        plan = plan_reversal(target_status, [], [])
        assert plan.review_reason and not plan.corrections and not plan.status_updates
    reverse_of_reverse = plan_reversal("Approved", [], [], target_is_reversal=True)
    assert reverse_of_reverse.review_reason and not reverse_of_reverse.corrections


def test_incomplete_stored_scope_requires_review():
    plan = plan_reversal("Approved", [], [NotifLite("N1", "E1", "Pending", ["missing"])])
    assert "incomplete" in plan.review_reason
    assert not plan.status_updates and not plan.corrections


def test_revision_diffs_recipient_item_sets_and_ignores_closed_items():
    old = [item("W1", "E1"), item("W2", "E2"), item("W3", "E3"), item("W4", "E4", status="Closed")]
    new = [item("W1", "E1"), item("W5", "E2"), item("W6", "E5")]
    plan = plan_revision(old, new)
    assert plan == RevisionPlan(keep=["E1"], update=["E2"], withdraw=["E3"], add=["E5"])


def test_action_lifecycle_transitions_match_contract():
    assert can_transition("Pending", "Acknowledged")
    assert can_transition("Pending", "Blocked")
    assert not can_transition("Pending", "Completed")
    assert can_transition("Blocked", "InProgress")
    assert not can_transition("Withdrawn", "InProgress")
