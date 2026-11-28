from __future__ import annotations

from app.core import (
    Org,
    PolicyConfig,
    build_content,
    can_view,
    select_recipients,
)
from app.schemas import ImpactItem


def impact(work_id: str, owner: str, *, depth: int = 1, status: str = "Open", notify: bool | None = None) -> ImpactItem:
    return ImpactItem(
        work_id=work_id,
        depth=depth,
        kind="direct" if depth == 1 else "indirect",
        via_work_id="W0",
        path=["W0", work_id],
        owner_id=owner,
        work_status=status,
        notify_owner=(status == "Open") if notify is None else notify,
        reason="test path",
    )


def test_recipient_deduplication_closed_switch_and_decider_switch():
    items = [
        impact("W2", "E1", depth=2),
        impact("W1", "E1"),
        impact("W1", "E1"),
        impact("W3", "E2", status="Closed", notify=True),
    ]
    decision = {"decider_id": "E1"}
    defaults = select_recipients(Org({}, {}, {}, []), decision, items)
    assert list(defaults) == ["E1"]
    assert [item.work_id for item in defaults["E1"]] == ["W1", "W2"]
    with_closed = select_recipients(Org({}, {}, {}, []), decision, items, PolicyConfig(closed_item_notifies_owner=True))
    assert [item.work_id for item in with_closed["E2"]] == ["W3"]
    without_decider = select_recipients(Org({}, {}, {}, []), decision, items, PolicyConfig(notify_decider_if_owner=False))
    assert without_decider == {}


def test_decision_redaction_and_item_level_visibility_guard():
    org = Org(
        employees={
            "E1": {"employee_id": "E1", "clearance": "Internal"},
            "E2": {"employee_id": "E2", "clearance": "Confidential"},
        },
        work={
            "W1": {"work_id": "W1", "program_id": "P1", "deliverable": "Public build", "due_date": "2026-12-01", "visibility": "Internal"},
            "W2": {"work_id": "W2", "program_id": "P1", "deliverable": "Secret security review", "due_date": "2026-12-02", "visibility": "Confidential"},
        },
        succ={},
        decisions=[],
    )
    decision = {
        "decision_type": "Suspend",
        "decision_text": "Suspend the confidential security review",
        "decider_id": "E2",
        "visibility": "Internal",
    }
    items = [impact("W1", "E1"), impact("W2", "E1", depth=2)]

    internal = build_content(org, decision, "E1", items)
    assert internal.redacted
    assert internal.decision_type is None
    assert internal.decision_text is None
    assert internal.decider_id is None
    assert [item.work_id for item in internal.your_items] == ["W1"]
    assert "Secret security review" not in internal.message
    assert "Suspend" not in internal.message
    serialized = str(internal.model_dump())
    for protected in ("W2", "Secret security review", "2026-12-02", "E2", "confidential security review"):
        assert protected not in serialized
    serialized = str(internal.model_dump())
    for protected in ("W2", "Secret security review", "2026-12-02", "E2", "confidential security review"):
        assert protected not in serialized

    confidential = build_content(org, decision, "E2", [impact("W2", "E2")])
    assert not confidential.redacted
    assert can_view("Confidential", "Internal")
    assert not can_view("Internal", "Confidential")


def test_confidential_decision_redacts_type_text_and_decider():
    org = Org(
        employees={"E1": {"employee_id": "E1", "clearance": "Internal"}},
        work={"W1": {"work_id": "W1", "program_id": "P1", "deliverable": "Build", "due_date": "2026-12-01", "visibility": "Internal"}},
        succ={},
        decisions=[],
    )
    decision = {"decision_type": "Budget revision", "decision_text": "Private amount", "decider_id": "E2", "visibility": "Confidential"}
    content = build_content(org, decision, "E1", [impact("W1", "E1")])
    assert content.redacted
    assert content.decision_type is None and content.decision_text is None and content.decider_id is None
    assert "Private amount" not in content.message
    assert "E2" not in content.message


def test_content_never_lists_another_employees_item():
    org = Org(
        employees={"E1": {"employee_id": "E1", "clearance": "Confidential"}},
        work={"W9": {"work_id": "W9", "program_id": "P1", "deliverable": "Someone else's work", "due_date": "2026-12-01", "visibility": "Internal"}},
        succ={},
        decisions=[],
    )
    decision = {"decision_type": "Suspend", "decision_text": "Details", "decider_id": "E1", "visibility": "Internal"}
    content = build_content(org, decision, "E1", [impact("W9", "E2")])
    assert content.redacted
    assert content.your_items == []
    assert "W9" not in content.message
    assert content.decision_text is None
