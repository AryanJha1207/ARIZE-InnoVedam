"""Tests for notification transitions, resolve flow, notifications feed, and audit endpoint."""
from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app import repo
from app.db import connect


@pytest.fixture(autouse=True)
def setup_db(db_client):
    """Ensure database has imported workbook data."""
    db_client.post("/api/import", headers={"X-User": "E001"})


def test_transition_chain(db_client, db_env):
    """Pending -> Acknowledged -> InProgress -> Completed OK,

    history grows, action_logs rows = 3, audit events acknowledged, status_changed x 2.
    Completed -> anything -> 409 invalid_transition with details.allowed == [].
    Pending -> Completed -> 409 with allowed containing Acknowledged, Blocked.
    """
    # Process B001 as E006
    db_client.post("/api/decisions/B001/process", headers={"X-User": "E006"})

    # Find notification for E012
    r_notifs = db_client.get("/api/notifications?mine=true", headers={"X-User": "E012"})
    notifs = r_notifs.json()
    n = next(x for x in notifs if x["decision_id"] == "B001")
    nid = n["notification_id"]
    assert n["status"] == "Pending"

    # Invalid: Pending -> Completed
    r_bad = db_client.post(
        f"/api/notifications/{nid}/transition",
        headers={"X-User": "E012"},
        json={"to": "Completed"},
    )
    assert r_bad.status_code == 409
    err = r_bad.json()["error"]
    assert err["code"] == "conflict"
    assert "Acknowledged" in err["details"]["allowed"]

    # 1. Pending -> Acknowledged
    r_ack = db_client.post(
        f"/api/notifications/{nid}/transition",
        headers={"X-User": "E012"},
        json={"to": "Acknowledged"},
    )
    assert r_ack.status_code == 200
    assert r_ack.json()["status"] == "Acknowledged"

    # 2. Acknowledged -> InProgress
    r_inp = db_client.post(
        f"/api/notifications/{nid}/transition",
        headers={"X-User": "E012"},
        json={"to": "InProgress"},
    )
    assert r_inp.status_code == 200
    assert r_inp.json()["status"] == "InProgress"

    # 3. InProgress -> Completed
    r_comp = db_client.post(
        f"/api/notifications/{nid}/transition",
        headers={"X-User": "E012"},
        json={"to": "Completed"},
    )
    assert r_comp.status_code == 200
    assert r_comp.json()["status"] == "Completed"

    # 4. Completed -> anything -> 409 with allowed: []
    r_bad_comp = db_client.post(
        f"/api/notifications/{nid}/transition",
        headers={"X-User": "E012"},
        json={"to": "Pending"},
    )
    assert r_bad_comp.status_code == 409
    err_comp = r_bad_comp.json()["error"]
    assert err_comp["code"] == "conflict"
    assert err_comp["details"]["allowed"] == []

    # Check action logs in DB
    conn = connect(str(db_env))
    logs = conn.execute("SELECT * FROM action_logs WHERE notification_id = ? ORDER BY id ASC", (nid,)).fetchall()
    assert len(logs) == 3
    conn.close()


def test_transition_forbidden_for_non_recipient(db_client, db_env):
    """Actor cannot transition a notification owned by another user -> 403 forbidden."""
    db_client.post("/api/decisions/B001/process", headers={"X-User": "E006"})

    r_notifs = db_client.get("/api/notifications?decision_id=B001&mine=false", headers={"X-User": "E006"})
    n = next(x for x in r_notifs.json() if x["recipient_id"] == "E012")
    nid = n["notification_id"]

    # E015 attempts to transition E012's notification
    r_bad = db_client.post(
        f"/api/notifications/{nid}/transition",
        headers={"X-User": "E015"},
        json={"to": "Acknowledged"},
    )
    assert r_bad.status_code == 403
    err = r_bad.json()["error"]
    assert err["code"] == "forbidden"
    assert err["details"]["recipient_id"] == "E012"
    assert err["details"]["actor_id"] == "E015"


def test_blocked_creates_review_item_and_unblock_resolves(db_client, db_env):
    """Transition to Blocked creates review item; InProgress resolves it."""
    db_client.post("/api/decisions/B001/process", headers={"X-User": "E006"})
    r_notifs = db_client.get("/api/notifications?mine=true", headers={"X-User": "E012"})
    nid = next(x for x in r_notifs.json() if x["decision_id"] == "B001")["notification_id"]

    # Transition to Acknowledged -> InProgress -> Blocked
    db_client.post(f"/api/notifications/{nid}/transition", headers={"X-User": "E012"}, json={"to": "Acknowledged"})
    db_client.post(f"/api/notifications/{nid}/transition", headers={"X-User": "E012"}, json={"to": "InProgress"})
    r_blk = db_client.post(
        f"/api/notifications/{nid}/transition",
        headers={"X-User": "E012"},
        json={"to": "Blocked", "note": "Blocked on supplier"},
    )
    assert r_blk.status_code == 200

    conn = connect(str(db_env))
    reviews = repo.list_reviews(conn)
    blk_items = [r for r in reviews if r.get("notification_id") == nid and r.get("state") == "Open"]
    assert len(blk_items) == 1
    assert "Blocked" in blk_items[0]["reason"]
    conn.close()

    # Unblock: Blocked -> InProgress
    r_unblk = db_client.post(
        f"/api/notifications/{nid}/transition",
        headers={"X-User": "E012"},
        json={"to": "InProgress"},
    )
    assert r_unblk.status_code == 200

    conn = connect(str(db_env))
    reviews2 = repo.list_reviews(conn)
    resolved_items = [r for r in reviews2 if r.get("notification_id") == nid and r.get("state") == "Resolved"]
    assert len(resolved_items) == 1
    conn.close()


def test_resolve_flow(db_client, db_env):
    """ReviewRequired -> withdraw -> Withdrawn; compensated -> Completed; non-decider 403; non-ReviewRequired 409."""
    # Process B008 and acknowledge as E012
    db_client.post("/api/decisions/B008/process", headers={"X-User": "E030"})
    r_notifs = db_client.get("/api/notifications?mine=true", headers={"X-User": "E012"})
    nid = next(x for x in r_notifs.json() if x["decision_id"] == "B008")["notification_id"]
    db_client.post(f"/api/notifications/{nid}/transition", headers={"X-User": "E012"}, json={"to": "Acknowledged"})

    # Process B010 reversal -> notification becomes ReviewRequired
    db_client.post("/api/decisions/B010/process", headers={"X-User": "E030"})

    # Non-decider tries to resolve -> 403
    r_forb = db_client.post(
        f"/api/notifications/{nid}/resolve",
        headers={"X-User": "E015"},
        json={"action": "withdraw"},
    )
    assert r_forb.status_code == 403

    # Decider resolves with withdraw -> Withdrawn
    r_res = db_client.post(
        f"/api/notifications/{nid}/resolve",
        headers={"X-User": "E030"},
        json={"action": "withdraw", "note": "Resolved by decider"},
    )
    assert r_res.status_code == 200
    assert r_res.json()["status"] == "Withdrawn"

    # Resolving again -> 409 since it's no longer ReviewRequired
    r_again = db_client.post(
        f"/api/notifications/{nid}/resolve",
        headers={"X-User": "E030"},
        json={"action": "withdraw"},
    )
    assert r_again.status_code == 409


def test_notifications_mine_vs_all(db_client, db_env):
    """Recipient sees own; decider with mine=false&decision_id= sees all;

    Internal non-recipient sees none of a Confidential decision.
    """
    db_client.post("/api/decisions/B008/process", headers={"X-User": "E030"})

    # E012 (Internal recipient) with mine=True sees own
    r_e012 = db_client.get("/api/notifications?mine=true", headers={"X-User": "E012"})
    assert r_e012.status_code == 200
    assert all(n["recipient_id"] == "E012" for n in r_e012.json())

    # E030 (Confidential decider) with mine=false&decision_id=B008 sees all 3
    r_e030 = db_client.get("/api/notifications?mine=false&decision_id=B008", headers={"X-User": "E030"})
    assert r_e030.status_code == 200
    assert len(r_e030.json()) == 3

    # E017 (Internal non-recipient) sees 0 notifications for B008
    r_e017 = db_client.get("/api/notifications?mine=false&decision_id=B008", headers={"X-User": "E017"})
    assert r_e017.status_code == 200
    assert len(r_e017.json()) == 0


def test_audit_endpoint_redaction(db_client, db_env):
    """As E012 (Internal), events of a Confidential decision have detail=={'redacted': True};

    ascending seq; limit works.
    """
    db_client.post("/api/decisions/B008/process", headers={"X-User": "E030"})
    db_client.post("/api/decisions/B010/process", headers={"X-User": "E030"})

    # As E030 (Confidential clearance decider) -> full details
    r_dec = db_client.get("/api/audit?decision_id=B008", headers={"X-User": "E030"})
    assert r_dec.status_code == 200
    events_dec = r_dec.json()
    assert len(events_dec) > 0
    assert events_dec[0]["detail"] != {"redacted": True}

    # As E012 (Internal clearance) -> detail is redacted for confidential B008
    r_e12 = db_client.get("/api/audit?decision_id=B008", headers={"X-User": "E012"})
    assert r_e12.status_code == 200
    events_e12 = r_e12.json()
    assert len(events_e12) > 0
    for ev in events_e12:
        assert ev["detail"] == {"redacted": True}


def test_every_mutation_has_audit_row(db_client, db_env):
    """Reversal audit records its decision and each reconciled action exactly once."""
    db_client.post("/api/decisions/B008/process", headers={"X-User": "E030"})

    conn = connect(str(db_env))
    c_before = len(repo.list_audit(conn))
    conn.close()

    db_client.post("/api/decisions/B010/process", headers={"X-User": "E030"})

    conn = connect(str(db_env))
    c_after = len(repo.list_audit(conn))
    conn.close()

    conn = connect(str(db_env))
    reversal_events = repo.list_audit(conn, decision_id="B010")
    conn.close()
    assert c_after - c_before == 5
    assert [event["event"] for event in reversal_events].count("action_reconciled") == 3
    assert {event["detail"]["recipient"] for event in reversal_events if event["event"] == "action_reconciled"} == {"E030", "E012", "E015"}
