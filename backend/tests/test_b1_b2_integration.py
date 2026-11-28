"""Focused boundary tests for B1 rules consumed by B2 services."""
from __future__ import annotations

from app.core import Org as CoreOrg, discover_impact as b1_discover_impact
from app.schemas import Employee, WorkItem, Dependency
from app.core.ingest import Org as BackendOrg
from app.services import actions, core_adapter, pipeline, visibility
from app.schemas import Notification


def _backend_org() -> BackendOrg:
    org = BackendOrg(
        employees=[
            Employee(employee_id="E1", team="A", role="Lead", clearance="Internal"),
            Employee(employee_id="E2", team="B", role="Member", clearance="Internal"),
        ],
        work_items=[
            WorkItem(work_id="W1", program_id="P1", deliverable="Root", owner_id="E1", team="A", status="Open", due_date="2026-12-01", visibility="Internal"),
            WorkItem(work_id="W2", program_id="P1", deliverable="Dependent", owner_id="E2", team="B", status="Open", due_date="2026-12-02", visibility="Internal"),
        ],
        dependencies=[Dependency(dependent_work_id="W2", prerequisite_work_id="W1", relationship="requires")],
    )
    org._build_indices()
    return org


def test_b2_adapter_preserves_prerequisite_to_dependent_direction():
    core = core_adapter.org_to_core(_backend_org())
    result = pipeline.discover_impact(core, "W1")[0]
    assert [item.work_id for item in result] == [item.work_id for item in b1_discover_impact(core, "W1")]
    assert core.succ == {"W1": ["W2"], "W2": []}


def test_pipeline_recipient_wrapper_uses_b1_grouping():
    core = core_adapter.org_to_core(_backend_org())
    impact = b1_discover_impact(core, "W1")
    decision = {"decision_id": "D1", "decider_id": "E1"}
    assert pipeline.select_recipients(core, impact, decision) == {"E1": ["W1"], "E2": ["W2"]}


def test_action_transition_service_uses_b1_transition_rule():
    assert actions.can_transition("Pending", "Acknowledged")
    assert not actions.can_transition("Completed", "Pending")


def test_notification_boundary_filters_confidential_item_for_recipient():
    org = _backend_org()
    org.work_items_by_id["W2"].visibility = "Confidential"
    notice = Notification(
        notification_id="N1", idempotency_key="K1", decision_id="D1", recipient_id="E2",
        kind="action", work_ids=["W2"], redacted=False,
        content={"redacted": False, "decision_text": "Secret", "work_ids": ["W2"]}, status="Pending",
    )
    viewer = org.employees_by_id["E2"]
    safe = visibility.restrict_notification(notice, viewer, org, "Internal")
    assert safe is not None
    assert safe.redacted
    assert safe.work_ids == []
    assert "decision_text" not in safe.content


def test_b1_org_type_remains_distinct_from_existing_backend_org():
    assert CoreOrg is not BackendOrg


def test_repository_integrity_check_and_database_transaction_rollback(tmp_path):
    import sqlite3
    import pytest

    from app import repo
    from app.db import connect, init_db, tx

    conn = connect(str(tmp_path / "atomic.db"))
    init_db(conn)
    with pytest.raises(RuntimeError, match="abort"):
        with tx(conn):
            conn.execute("INSERT INTO employees(employee_id, clearance) VALUES ('E1', 'Internal')")
            raise RuntimeError("abort")
    assert conn.execute("SELECT count(*) FROM employees").fetchone()[0] == 0
    repo.assert_referential_integrity(conn)

    conn.execute("INSERT INTO work_items(work_id, owner_id) VALUES ('W1', 'missing')")
    with pytest.raises(sqlite3.IntegrityError, match="work owner"):
        repo.assert_referential_integrity(conn)
    conn.close()


def test_root_item_clearance_restricts_decision_summary():
    from app.schemas import DecisionSummary

    org = _backend_org()
    org.work_items_by_id["W1"].visibility = "Confidential"
    viewer = org.employees_by_id["E2"]
    summary = DecisionSummary(
        decision_id="D1", timestamp="2026-11-01", program_id="P1", root_work_id="W1",
        decider_id="E1", decision_type="Suspend", status="Approved", visibility="Internal",
        decision_text="Private instruction",
    )
    safe = visibility.restrict_summary(summary, viewer, org)
    assert safe.root_work_id == "REDACTED"
    assert safe.decision_text == "Confidential decision"
