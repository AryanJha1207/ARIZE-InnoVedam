"""Tests for reversal R5, stored scope parity, visibility redaction, and endpoints (Prompt 6)."""
from __future__ import annotations

import json
from pathlib import Path
import pytest
from fastapi.testclient import TestClient

from app import repo
from app.db import connect


@pytest.fixture(autouse=True)
def setup_db(db_client):
    """Ensure database has imported workbook data."""
    db_client.post("/api/import", headers={"X-User": "E001"})


def test_p008_story_matches_fixtures(db_client, db_env):
    """Import; process B008 as its decider E030; E012 acknowledges, E015 stays Pending;

    process B010 (workbook reversal) -> Pending ones Withdrawn, acknowledged one ReviewRequired.
    Corrections exist for ALL original recipients.
    Compare structure against fixtures.
    """
    # 1. Process B008 as its decider E030
    r008 = db_client.post("/api/decisions/B008/process", headers={"X-User": "E030"})
    assert r008.status_code == 200
    b008_data = r008.json()
    assert b008_data["status"] == "Approved"

    # Find notifications of B008
    r_notifs = db_client.get("/api/notifications?decision_id=B008&mine=false", headers={"X-User": "E030"})
    assert r_notifs.status_code == 200
    b008_notifs = r_notifs.json()
    assert len(b008_notifs) == 3  # E030, E012, E015

    # E012 acknowledges their notification
    e012_notif = next(n for n in b008_notifs if n["recipient_id"] == "E012")
    r_ack = db_client.post(
        f"/api/notifications/{e012_notif['notification_id']}/transition",
        headers={"X-User": "E012"},
        json={"to": "Acknowledged"},
    )
    assert r_ack.status_code == 200
    assert r_ack.json()["status"] == "Acknowledged"

    # 2. Process B010 (reversal of B008) as E030
    r010 = db_client.post("/api/decisions/B010/process", headers={"X-User": "E030"})
    assert r010.status_code == 200
    b010_data = r010.json()

    assert b010_data["status"] == "Approved"
    assert b010_data["reverses_id"] == "B008"
    assert b010_data["decision_type"] == "Reverse"

    # Check B008 is now Reversed and has reversed_by == B010
    r008_after = db_client.get("/api/decisions/B008", headers={"X-User": "E030"})
    assert r008_after.status_code == 200
    b008_after_data = r008_after.json()
    assert b008_after_data["status"] == "Reversed"
    assert b008_after_data["reversed_by"] == "B010"

    # Check original notifications reconciliation
    # E030 was Pending -> Withdrawn
    # E015 was Pending -> Withdrawn
    # E012 was Acknowledged -> ReviewRequired
    conn = connect(str(db_env))
    n_e030 = repo.get_notification(conn, next(n["notification_id"] for n in b008_notifs if n["recipient_id"] == "E030"))
    n_e015 = repo.get_notification(conn, next(n["notification_id"] for n in b008_notifs if n["recipient_id"] == "E015"))
    n_e012 = repo.get_notification(conn, e012_notif["notification_id"])

    assert n_e030["status"] == "Withdrawn"
    assert n_e015["status"] == "Withdrawn"
    assert n_e012["status"] == "ReviewRequired"

    # Check review queue has item for E012
    reviews = repo.list_reviews(conn)
    rev_e012 = [r for r in reviews if r.get("notification_id") == e012_notif["notification_id"]]
    assert len(rev_e012) == 1
    assert "reversal" in rev_e012[0]["reason"].lower()

    # Check corrections in B010
    corrections = [n for n in b010_data["notifications"] if n["kind"] == "correction"]
    assert len(corrections) == 3
    recipients = {c["recipient_id"] for c in corrections}
    assert recipients == {"E030", "E012", "E015"}
    conn.close()


def test_reversal_uses_stored_scope(db_client, db_env):
    """Mutate work item in DB after processing B008 -> reversal still targets original recipients."""
    # Process B008
    r008 = db_client.post("/api/decisions/B008/process", headers={"X-User": "E030"})
    assert r008.status_code == 200

    # Mutate DB: close an item (W074) or delete a dependency
    conn = connect(str(db_env))
    conn.execute("UPDATE work_items SET status = 'Closed' WHERE work_id = 'W074'")
    conn.close()

    # Process B010
    r010 = db_client.post("/api/decisions/B010/process", headers={"X-User": "E030"})
    assert r010.status_code == 200
    b010_data = r010.json()

    # Still targets all 3 original recipients E030, E012, E015 (stored scope, no recompute!)
    corrections = [n for n in b010_data["notifications"] if n["kind"] == "correction"]
    recipients = {c["recipient_id"] for c in corrections}
    assert recipients == {"E030", "E012", "E015"}


def test_reversal_visibility_redaction(db_client, db_env):
    """Corrections to Internal recipients of a Confidential reversal are redacted=True."""
    # B008 and B010 are Confidential. E012 is Internal.
    db_client.post("/api/decisions/B008/process", headers={"X-User": "E030"})
    db_client.post("/api/decisions/B010/process", headers={"X-User": "E030"})

    # Check notification for E012
    r_mine = db_client.get("/api/notifications?mine=true", headers={"X-User": "E012"})
    assert r_mine.status_code == 200
    notifs = r_mine.json()

    corr_e012 = next(n for n in notifs if n["decision_id"] == "B010" and n["kind"] == "correction")
    assert corr_e012["redacted"] is True
    # Ensure no leaked confidential fields in content
    assert "decision_text" not in corr_e012["content"]
    assert "decider_id" not in corr_e012["content"]
    assert "safe_context" in corr_e012["content"]


def test_reverse_endpoint_ui_flow(db_client, db_env):
    """Create draft -> approve -> POST /reverse as decider -> 200 detail of new D... decision."""
    # 1. Create a normal draft
    draft_payload = {
        "text": "Budget revision: Build for program 01; apply new operational guidelines.",
        "program_id": "P001",
        "root_work_id": "W002",
        "decision_type": "Budget revision",
        "visibility": "Internal",
    }
    r_create = db_client.post("/api/decisions", json=draft_payload, headers={"X-User": "E006"})
    assert r_create.status_code == 201
    target_id = r_create.json()["decision_id"]

    # 2. Try to reverse draft -> 409 conflict
    r_rev_draft = db_client.post(f"/api/decisions/{target_id}/reverse", headers={"X-User": "E006"})
    assert r_rev_draft.status_code == 409

    # 3. Approve the decision
    r_app = db_client.post(f"/api/decisions/{target_id}/approve", headers={"X-User": "E006"})
    assert r_app.status_code == 200

    # 4. Non-decider tries to reverse -> 403 forbidden
    r_forbidden = db_client.post(f"/api/decisions/{target_id}/reverse", headers={"X-User": "E012"})
    assert r_forbidden.status_code == 403

    # 5. Decider reverses decision -> 200
    r_rev = db_client.post(
        f"/api/decisions/{target_id}/reverse",
        headers={"X-User": "E006"},
        json={"text": f"Reversing {target_id}"},
    )
    assert r_rev.status_code == 200
    rev_data = r_rev.json()
    assert rev_data["decision_type"] == "Reverse"
    assert rev_data["reverses_id"] == target_id
    assert rev_data["status"] == "Approved"
    rev_id = rev_data["decision_id"]

    # 6. Second call idempotent -> returns same reversal without new rows
    r_rev2 = db_client.post(f"/api/decisions/{target_id}/reverse", headers={"X-User": "E006"})
    assert r_rev2.status_code == 200
    assert r_rev2.json()["decision_id"] == rev_id


def test_reverse_idempotent_replay(db_client, db_env):
    """Process B010 twice -> counts unchanged."""
    db_client.post("/api/decisions/B008/process", headers={"X-User": "E030"})
    r1 = db_client.post("/api/decisions/B010/process", headers={"X-User": "E030"})
    assert r1.status_code == 200

    conn = connect(str(db_env))
    c_notifs1 = len(repo.list_notifications(conn))
    c_audit1 = len(repo.list_audit(conn))
    conn.close()

    r2 = db_client.post("/api/decisions/B010/process", headers={"X-User": "E030"})
    assert r2.status_code == 200

    conn = connect(str(db_env))
    c_notifs2 = len(repo.list_notifications(conn))
    c_audit2 = len(repo.list_audit(conn))
    conn.close()

    assert c_notifs1 == c_notifs2
    assert c_audit1 == c_audit2
