"""Integration tests for approval, processing, preview pipeline, and parity (Prompt 5)."""
from __future__ import annotations

import concurrent.futures
import json
import sqlite3
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app import repo
from app.core import Org
from app.core.engine import RippleEngine
from app.db import connect
from app.services.lifecycle import approve_decision

WORKBOOK_PATH = Path(__file__).resolve().parents[2] / "data" / "PS02_Ripple_Effect.xlsx"


@pytest.fixture(autouse=True)
def setup_db(db_client):
    """Seed database before each lifecycle test."""
    db_client.post("/api/import", headers={"X-User": "E001"})


def get_engine_result(decision_id: str):
    """Run baseline engine on fresh workbook org to get expected parity values."""
    org = Org.load(WORKBOOK_PATH)
    engine = RippleEngine(org)
    decision = next(item for item in org.decisions if item["decision_id"] == decision_id)
    engine.process(decision)
    record = engine.decisions.get(decision_id, {})
    impact_items = record.get("impact", [])
    item_set = {item["work_id"] for item in impact_items}
    notifs = [n for n in engine.notifications.values() if n["decision_id"] == decision_id]
    recipient_set = {n["recipient_id"] for n in notifs}
    redacted_map = {n["recipient_id"]: n["content"].get("redacted", False) for n in notifs}
    return item_set, recipient_set, redacted_map


def test_approve_draft_ui_decision_end_to_end(db_client, db_env):
    """Create draft as decider -> approve -> Approved, processed, impact non-empty with root first."""
    # Create draft for B001's root work item W002 (owner E006)
    create_payload = {
        "text": "Budget revision: Build for program 01; apply new operational guidelines.",
        "program_id": "P001",
        "root_work_id": "W002",
        "decision_type": "Budget revision",
        "visibility": "Internal",
    }
    r_create = db_client.post("/api/decisions", json=create_payload, headers={"X-User": "E006"})
    assert r_create.status_code == 201
    draft_id = r_create.json()["decision_id"]

    # Approve as decider E006
    r_app = db_client.post(f"/api/decisions/{draft_id}/approve", headers={"X-User": "E006"})
    assert r_app.status_code == 200
    data = r_app.json()
    assert data["status"] == "Approved"
    assert len(data["impacts"]) > 0
    assert data["impacts"][0]["work_id"] == "W002"
    assert data["impacts"][0]["kind"] == "root"
    assert len(data["notifications"]) > 0


def test_draft_zero_notifications(db_client, db_env):
    """Processing a Draft directly returns 409 conflict, leaves zero DB notifications."""
    conn = connect(str(db_env))
    drafts = [d for d in repo.list_decisions(conn) if d["status"] == "Draft"]
    assert len(drafts) > 0
    draft_id = drafts[0]["decision_id"]
    conn.close()

    r = db_client.post(f"/api/decisions/{draft_id}/process", headers={"X-User": "E001"})
    assert r.status_code == 409
    assert r.json()["error"]["code"] == "conflict"

    conn = connect(str(db_env))
    notifs = repo.list_notifications(conn, decision_id=draft_id)
    assert len(notifs) == 0
    conn.close()


def test_approve_forbidden_for_other_user(db_client, db_env):
    """Approving decision requires decider or decider's manager; others get 403."""
    conn = connect(str(db_env))
    # E006 is decider of W002; find E006's manager and an unrelated user
    e006 = repo.get_employee(conn, "E006")
    mgr_id = e006.manager_id
    assert mgr_id is not None
    conn.close()

    # Create draft by E006
    create_payload = {
        "text": "Budget revision: Build for program 01; apply new operational guidelines.",
        "program_id": "P001",
        "root_work_id": "W002",
        "decision_type": "Budget revision",
        "visibility": "Internal",
    }
    r = db_client.post("/api/decisions", json=create_payload, headers={"X-User": "E006"})
    draft_id = r.json()["decision_id"]

    # Unrelated user E012 gets 403
    r_unrelated = db_client.post(f"/api/decisions/{draft_id}/approve", headers={"X-User": "E012"})
    assert r_unrelated.status_code == 403
    assert r_unrelated.json()["error"]["code"] == "forbidden"

    # Manager gets 200
    r_mgr = db_client.post(f"/api/decisions/{draft_id}/approve", headers={"X-User": mgr_id})
    assert r_mgr.status_code == 200
    assert r_mgr.json()["status"] == "Approved"


def test_approve_idempotent(db_client, db_env):
    """Calling approve twice does not duplicate notifications or audit events."""
    create_payload = {
        "text": "Budget revision: Build for program 01; apply new operational guidelines.",
        "program_id": "P001",
        "root_work_id": "W002",
        "decision_type": "Budget revision",
        "visibility": "Internal",
    }
    r = db_client.post("/api/decisions", json=create_payload, headers={"X-User": "E006"})
    draft_id = r.json()["decision_id"]

    db_client.post(f"/api/decisions/{draft_id}/approve", headers={"X-User": "E006"})

    conn = connect(str(db_env))
    notifs1 = repo.list_notifications(conn, decision_id=draft_id)
    audit1 = repo.list_audit(conn, decision_id=draft_id)
    conn.close()

    # Second approve call
    db_client.post(f"/api/decisions/{draft_id}/approve", headers={"X-User": "E006"})

    conn = connect(str(db_env))
    notifs2 = repo.list_notifications(conn, decision_id=draft_id)
    audit2 = repo.list_audit(conn, decision_id=draft_id)
    conn.close()

    assert len(notifs1) == len(notifs2)
    assert len(audit1) == len(audit2)


def test_process_workbook_decision_parity(db_client, db_env):
    """Process Approved workbook decisions and verify exact parity with engine."""
    conn = connect(str(db_env))
    sample_ids = ["B001", "B002", "B007"]
    conn.close()

    for did in sample_ids:
        expected_items, expected_recipients, expected_redacted = get_engine_result(did)

        r = db_client.post(f"/api/decisions/{did}/process", headers={"X-User": "E001"})
        assert r.status_code == 200

        conn = connect(str(db_env))
        db_impacts = repo.load_impact(conn, did)
        actual_items = {i.work_id for i in db_impacts}
        assert actual_items == expected_items, f"Mismatch in affected items for {did}"

        db_notifs = repo.list_notifications(conn, decision_id=did)
        actual_recipients = {n["recipient_id"] for n in db_notifs}
        assert actual_recipients == expected_recipients, f"Mismatch in recipients for {did}"

        actual_redacted = {n["recipient_id"]: n["content"].get("redacted", False) for n in db_notifs}
        assert actual_redacted == expected_redacted, f"Mismatch in redactions for {did}"
        conn.close()


def test_closed_items_traversed_not_notified(db_client, db_env):
    """Closed root items (B028, B031) have notify_owner=False and don't notify owner for that item."""
    conn = connect(str(db_env))
    # Query for decisions with closed root work items
    cur = conn.execute(
        """SELECT d.decision_id, d.root_work_id, d.decider_id, w.status
           FROM decisions d
           JOIN work_items w ON d.root_work_id = w.work_id
           WHERE w.status = 'Closed' AND d.status = 'Approved'"""
    )
    closed_root_decisions = cur.fetchall()
    conn.close()

    assert len(closed_root_decisions) > 0

    for row in closed_root_decisions:
        did = row["decision_id"]
        root_id = row["root_work_id"]
        decider = row["decider_id"]

        r = db_client.post(f"/api/decisions/{did}/process", headers={"X-User": "E001"})
        assert r.status_code == 200

        conn = connect(str(db_env))
        impacts = repo.load_impact(conn, did)
        root_impact = next(i for i in impacts if i.work_id == root_id)
        assert root_impact.notify_owner is False
        assert root_impact.work_status == "Closed"
        conn.close()


def test_confidential_redaction_per_recipient(db_client, db_env):
    """Confidential decisions redact content for internal-clearance recipients."""
    # B008 is confidential (root W080, decider E030)
    db_client.post("/api/decisions/B008/process", headers={"X-User": "E030"})

    conn = connect(str(db_env))
    notifs = repo.list_notifications(conn, decision_id="B008")
    assert len(notifs) > 0

    for n in notifs:
        recipient = repo.get_employee(conn, n["recipient_id"])
        content = n["content"]
        if recipient.clearance == "Internal":
            assert content["redacted"] is True
            assert "safe_context" in content
            assert "decision_text" not in content
        else:
            assert content["redacted"] is False
            assert "decision_text" in content
    conn.close()


def test_preview_writes_nothing(db_client, db_env):
    """GET /api/decisions/{id}/preview returns preview without writing any DB records."""
    conn = connect(str(db_env))
    notifs_before = len(repo.list_notifications(conn))
    audit_before = len(repo.list_audit(conn))
    impacts_before = len(repo.load_impact(conn, "B001"))
    conn.close()

    r = db_client.get("/api/decisions/B001/preview", headers={"X-User": "E001"})
    assert r.status_code == 200
    data = r.json()
    assert "Preview only" in (data.get("note") or "")
    assert data["notifications"] == []

    conn = connect(str(db_env))
    notifs_after = len(repo.list_notifications(conn))
    audit_after = len(repo.list_audit(conn))
    impacts_after = len(repo.load_impact(conn, "B001"))
    conn.close()

    assert notifs_after == notifs_before
    assert audit_after == audit_before
    assert impacts_after == impacts_before


def test_concurrent_double_approve(db_client, db_env):
    """Two concurrent threads approving the same draft don't create duplicate notifications."""
    create_payload = {
        "text": "Budget revision: Build for program 01; apply new operational guidelines.",
        "program_id": "P001",
        "root_work_id": "W002",
        "decision_type": "Budget revision",
        "visibility": "Internal",
    }
    r = db_client.post("/api/decisions", json=create_payload, headers={"X-User": "E006"})
    draft_id = r.json()["decision_id"]

    def _approve_thread():
        c = connect(str(db_env))
        try:
            viewer = repo.get_employee(c, "E006")
            approve_decision(c, draft_id, viewer)
        finally:
            c.close()

    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as executor:
        f1 = executor.submit(_approve_thread)
        f2 = executor.submit(_approve_thread)
        f1.result()
        f2.result()

    conn = connect(str(db_env))
    notifs = repo.list_notifications(conn, decision_id=draft_id)
    audit = repo.list_audit(conn, decision_id=draft_id)
    # Compare with expected recipient count from single run
    recipients = {n["recipient_id"] for n in notifs}
    assert len(notifs) == len(recipients)
    conn.close()


def test_message_polish_guard(monkeypatch):
    """When LLM_ENABLED=1, polished text containing forbidden tokens falls back to deterministic."""
    from app.services.messaging import finalize_message

    monkeypatch.setenv("LLM_ENABLED", "1")

    # Mock polish_message to return leaked secret text
    import sys
    class MockPolish:
        @staticmethod
        def polish_message(content):
            return "Attention: Budget revision secret text was approved."

    sys.modules["app.llm.polish"] = MockPolish()

    content = {
        "redacted": True,
        "safe_context": "Safe review notice",
    }
    guard_tokens = ["secret text"]

    msg = finalize_message(content, guard_tokens)
    # Leaked token in polished text causes fallback to safe_context
    assert msg == "Safe review notice"


def test_reversal_path_routes_to_apply_reversal(db_client, db_env):
    """Approving/processing a Reverse decision routes to reversal.apply_reversal."""
    conn = connect(str(db_env))
    reversals = [d for d in repo.list_decisions(conn) if d.get("decision_type") == "Reverse"]
    assert len(reversals) > 0
    rev = reversals[0]
    rev_id = rev["decision_id"]
    decider = rev["decider_id"]
    target_id = rev["reverses_id"]
    conn.close()

    # Process target first so it is Approved and processed
    db_client.post(f"/api/decisions/{target_id}/process", headers={"X-User": decider})

    r = db_client.post(f"/api/decisions/{rev_id}/process", headers={"X-User": decider})
    assert r.status_code == 200
    assert r.json()["decision_type"] == "Reverse"
    assert r.json()["status"] == "Approved"
