from __future__ import annotations

from app.core import RevisionPlan, plan_revision
from app.schemas import ImpactItem


def impact_item(work_id: str, owner_id: str, *, status: str = "Open", notify_owner: bool | None = None) -> ImpactItem:
    eligible = status == "Open" if notify_owner is None else notify_owner
    return ImpactItem(
        work_id=work_id,
        depth=1,
        kind="direct",
        via_work_id="root",
        path=["root", work_id],
        owner_id=owner_id,
        work_status=status,
        notify_owner=eligible,
        reason="synthetic test impact",
    )


def test_identical_scopes_keep_each_recipient():
    old = [impact_item("task-a", "person-a"), impact_item("task-b", "person-b")]
    new = list(reversed(old))
    assert plan_revision(old, new) == RevisionPlan(keep=["person-a", "person-b"])


def test_complete_impact_branch_removal_withdraws_only_removed_owner():
    old = [impact_item("task-a", "person-a"), impact_item("branch-task", "person-b")]
    new = [impact_item("task-a", "person-a")]
    assert plan_revision(old, new) == RevisionPlan(keep=["person-a"], withdraw=["person-b"])


def test_new_impact_branch_adds_new_owner():
    old = [impact_item("task-a", "person-a")]
    new = [impact_item("task-a", "person-a"), impact_item("new-branch-task", "person-c")]
    assert plan_revision(old, new) == RevisionPlan(keep=["person-a"], add=["person-c"])


def test_recipient_losing_one_item_is_updated():
    old = [impact_item("task-a", "person-a"), impact_item("task-b", "person-a")]
    new = [impact_item("task-a", "person-a")]
    assert plan_revision(old, new) == RevisionPlan(update=["person-a"])


def test_recipient_gaining_one_item_is_updated():
    old = [impact_item("task-a", "person-a")]
    new = [impact_item("task-a", "person-a"), impact_item("task-b", "person-a")]
    assert plan_revision(old, new) == RevisionPlan(update=["person-a"])


def test_recipient_with_unchanged_item_set_is_kept():
    old = [impact_item("task-a", "person-a"), impact_item("task-b", "person-b")]
    new = [impact_item("task-b", "person-b"), impact_item("task-a", "person-a")]
    assert plan_revision(old, new).keep == ["person-a", "person-b"]


def test_recipient_whose_entire_scope_disappears_is_withdrawn():
    old = [impact_item("task-a", "person-a")]
    assert plan_revision(old, []).withdraw == ["person-a"]


def test_new_recipient_is_added():
    plan = plan_revision([], [impact_item("new-task", "person-z")])
    assert plan.add == ["person-z"]


def test_empty_old_scope_adds_all_new_recipients():
    plan = plan_revision([], [impact_item("task-a", "person-b"), impact_item("task-b", "person-a")])
    assert plan == RevisionPlan(add=["person-a", "person-b"])


def test_empty_new_scope_withdraws_all_old_recipients():
    plan = plan_revision([impact_item("task-a", "person-b"), impact_item("task-b", "person-a")], [])
    assert plan == RevisionPlan(withdraw=["person-a", "person-b"])


def test_multiple_recipients_with_overlapping_different_sets_are_classified_independently():
    old = [
        impact_item("shared", "person-a"),
        impact_item("removed", "person-a"),
        impact_item("shared", "person-b"),
        impact_item("stays", "person-c"),
        impact_item("only-old", "person-d"),
    ]
    new = [
        impact_item("shared", "person-a"),
        impact_item("shared", "person-b"),
        impact_item("added", "person-b"),
        impact_item("stays", "person-c"),
        impact_item("only-new", "person-e"),
    ]
    assert plan_revision(old, new) == RevisionPlan(
        keep=["person-c"],
        update=["person-a", "person-b"],
        withdraw=["person-d"],
        add=["person-e"],
    )


def test_closed_items_do_not_create_revision_recipients():
    old = [impact_item("closed-old", "person-a", status="Closed", notify_owner=True)]
    new = [impact_item("closed-new", "person-b", status="Closed", notify_owner=True)]
    assert plan_revision(old, new) == RevisionPlan()


def test_result_buckets_have_deterministic_order():
    old = [impact_item("old-z", "person-z"), impact_item("same-b", "person-b"), impact_item("same-a", "person-a")]
    new = [impact_item("new-y", "person-y"), impact_item("same-a", "person-a"), impact_item("changed-b", "person-b")]
    plan = plan_revision(old, new)
    assert plan.keep == ["person-a"]
    assert plan.update == ["person-b"]
    assert plan.withdraw == ["person-z"]
    assert plan.add == ["person-y"]


def test_repeated_calls_return_equivalent_plans():
    old = [impact_item("task-a", "person-a"), impact_item("task-b", "person-b")]
    new = [impact_item("task-a", "person-a"), impact_item("task-c", "person-b"), impact_item("task-d", "person-c")]
    assert plan_revision(old, new) == plan_revision(old, new)
