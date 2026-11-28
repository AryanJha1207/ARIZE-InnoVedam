"""Pure unit tests for services/visibility.py."""
from __future__ import annotations

from app.core.ingest import Org
from app.schemas import (
    AuditEvent,
    Decision,
    DecisionDetail,
    DecisionSummary,
    Employee,
    WorkItem,
    GraphEdge,
    GraphNode,
    ImpactItem,
    Notification,
    ProgramGraph,
)
from app.services import visibility


def test_internal_viewer_redactions():
    internal_viewer = Employee(
        employee_id="E012",
        team="Engineering",
        role="Engineer",
        manager_id="E001",
        clearance="Internal",
    )
    confidential_viewer = Employee(
        employee_id="E030",
        team="Security",
        role="Lead",
        manager_id=None,
        clearance="Confidential",
    )

    summary = DecisionSummary(
        decision_id="B008",
        timestamp="2026-09-22 11:00:00",
        program_id="P008",
        root_work_id="W080",
        decider_id="E030",
        decision_type="Suspend",
        status="Approved",
        visibility="Confidential",
        decision_text="Secret text",
    )

    # Internal viewer gets redacted summary
    r_sum = visibility.restrict_summary(summary, internal_viewer)
    assert r_sum.decision_text == "Confidential decision"
    assert r_sum.decision_type == "Other"
    assert r_sum.decider_id == "REDACTED"
    assert r_sum.root_work_id == "REDACTED"

    # Confidential viewer sees original summary
    c_sum = visibility.restrict_summary(summary, confidential_viewer)
    assert c_sum.decision_text == "Secret text"
    assert c_sum.decider_id == "E030"

    # DecisionDetail redaction
    detail = DecisionDetail(
        decision_id="B008",
        timestamp="2026-09-22 11:00:00",
        program_id="P008",
        root_work_id="W080",
        decider_id="E030",
        decision_type="Suspend",
        status="Approved",
        visibility="Confidential",
        decision_text="Secret text",
        impacts=[
            ImpactItem(
                work_id="W080",
                depth=0,
                kind="root",
                path=["W080"],
                owner_id="E030",
                work_status="Open",
                notify_owner=True,
                reason="root",
            ),
            ImpactItem(
                work_id="W074",
                depth=1,
                kind="direct",
                via_work_id="W080",
                path=["W080", "W074"],
                owner_id="E012",
                work_status="Open",
                notify_owner=True,
                reason="direct",
            ),
        ],
        notifications=[
            Notification(
                notification_id="N001",
                idempotency_key="k1",
                decision_id="B008",
                recipient_id="E030",
                kind="action",
                work_ids=["W080"],
                redacted=False,
                content={"text": "clear"},
                status="Pending",
            ),
            Notification(
                notification_id="N002",
                idempotency_key="k2",
                decision_id="B008",
                recipient_id="E012",
                kind="action",
                work_ids=["W074"],
                redacted=True,
                content={"text": "redacted"},
                status="Pending",
            ),
        ],
    )

    r_detail = visibility.restrict_detail(detail, internal_viewer)
    assert r_detail.decision_text == "Confidential decision"
    assert len(r_detail.impacts) == 1
    assert r_detail.impacts[0].work_id == "W074"
    assert r_detail.impacts[0].path == ["W074"]
    assert r_detail.impacts[0].via_work_id is None
    assert r_detail.impacts[0].reason == "Affected by a confidential decision"
    assert len(r_detail.notifications) == 1
    assert r_detail.notifications[0].recipient_id == "E012"

    # Audit event redaction
    ev = AuditEvent(decision_id="B008", event="decision_received", actor="E030", detail={"foo": "secret"})
    r_ev = visibility.restrict_audit_event(ev, "Confidential", internal_viewer)
    assert r_ev.detail == {"redacted": True}

    c_ev = visibility.restrict_audit_event(ev, "Confidential", confidential_viewer)
    assert c_ev.detail == {"foo": "secret"}


def test_visible_notifications():
    internal_viewer = Employee(
        employee_id="E012",
        team="Engineering",
        role="Engineer",
        manager_id="E001",
        clearance="Internal",
    )
    decider = Employee(
        employee_id="E030",
        team="Security",
        role="Lead",
        manager_id="E020",
        clearance="Confidential",
    )
    manager_cleared = Employee(
        employee_id="E020",
        team="Security",
        role="Director",
        manager_id=None,
        clearance="Confidential",
    )
    manager_uncleared = Employee(
        employee_id="E020",
        team="Security",
        role="Director",
        manager_id=None,
        clearance="Internal",
    )

    visible_work = [
        WorkItem(work_id="W080", program_id="P008", deliverable="Root", owner_id="E030", team="Security", status="Open", due_date="2026-10-01", visibility="Internal"),
        WorkItem(work_id="W074", program_id="P008", deliverable="Launch assets", owner_id="E012", team="Engineering", status="Open", due_date="2026-10-02", visibility="Internal"),
    ]
    org = Org(employees=[internal_viewer, decider, manager_cleared], work_items=visible_work)
    org._build_indices()

    decision = Decision(
        decision_id="B008",
        timestamp="2026-09-22 11:00:00",
        program_id="P008",
        root_work_id="W080",
        decider_id="E030",
        decision_type="Suspend",
        status="Approved",
        visibility="Confidential",
        decision_text="Secret",
    )

    notifs = [
        Notification(
            notification_id="N001",
            idempotency_key="k1",
            decision_id="B008",
            recipient_id="E030",
            kind="action",
            work_ids=["W080"],
            redacted=False,
            content={},
            status="Pending",
        ),
        Notification(
            notification_id="N002",
            idempotency_key="k2",
            decision_id="B008",
            recipient_id="E012",
            kind="action",
            work_ids=["W074"],
            redacted=True,
            content={},
            status="Pending",
        ),
    ]

    # Recipient sees only own
    v_e012 = visibility.visible_notifications(notifs, decision, internal_viewer, org)
    assert len(v_e012) == 1
    assert v_e012[0].recipient_id == "E012"

    # Decider sees all
    v_decider = visibility.visible_notifications(notifs, decision, decider, org)
    assert len(v_decider) == 2

    # Cleared manager sees all
    v_mgr_c = visibility.visible_notifications(notifs, decision, manager_cleared, org)
    assert len(v_mgr_c) == 2

    # Uncleared manager sees only own (which is 0 here)
    org_uncleared = Org(employees=[internal_viewer, decider, manager_uncleared], work_items=visible_work)
    org_uncleared._build_indices()
    v_mgr_u = visibility.visible_notifications(notifs, decision, manager_uncleared, org_uncleared)
    assert len(v_mgr_u) == 0
