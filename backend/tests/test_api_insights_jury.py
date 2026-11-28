"""API tests for insights, restricted insights, acknowledgements, escalation, loop closure, and jury/run."""
from __future__ import annotations

import json

from app import repo
from app.db import connect


def test_api_insights_redaction_and_backward_compat(db_client) -> None:
    db_client.post("/api/import", headers={"X-User": "E001"})
    db_client.post("/api/replay", headers={"X-User": "E001"}, json={"split": "all"})

    # Decider E030 sees full insights on B008
    r_full = db_client.get("/api/decisions/B008", headers={"X-User": "E030"})
    assert r_full.status_code == 200
    full_data = r_full.json()
    assert full_data["insights"] is not None
    assert "priority" in full_data["insights"]
    assert full_data["insights"]["efficiency"]["notified"] == 3

    # Internal viewer E012 sees strictly restricted insights (zero confidential leaks)
    r_red = db_client.get("/api/decisions/B008", headers={"X-User": "E012"})
    assert r_red.status_code == 200
    red_data = r_red.json()
    insights = red_data["insights"]
    assert insights is not None
    assert insights["efficiency"] is None
    assert insights["acknowledgements"] is None
    assert insights["priority"]["teams"] == []
    assert list(insights["actions"].keys()) == ["E012"]

    serialized_insights = json.dumps(insights).lower()
    for secret in ("e030", "e015", "w080", "w075", "w076", "suspend", "security review"):
        assert secret not in serialized_insights
    assert red_data["decision_text"] == "Confidential decision"
    assert red_data["decider_id"] == "REDACTED"
    assert red_data["root_work_id"] == "REDACTED"


def test_api_escalation_and_loop_closure_and_acknowledgements(db_client, db_env) -> None:
    db_client.post("/api/import", headers={"X-User": "E001"})
    # Process B008 only first
    db_client.post("/api/decisions/B008/process", headers={"X-User": "E030"})

    # Acknowledgements endpoint: decider/manager allowed, recipient forbidden
    r_forbid = db_client.get(
        "/api/decisions/B008/acknowledgements?as_of=2026-09-23T12:00:00%2B05:30",
        headers={"X-User": "E012"},
    )
    assert r_forbid.status_code == 403

    r_acks = db_client.get(
        "/api/decisions/B008/acknowledgements?as_of=2099-01-01T00:00:00%2B05:30",
        headers={"X-User": "E030"},
    )
    assert r_acks.status_code == 200
    acks = r_acks.json()
    assert len(acks) == 3
    assert all(a["overdue"] is True for a in acks)

    # E012 acknowledges B008, E030 blocks B008 -> triggers escalation_flagged
    notifs_e012 = db_client.get("/api/notifications", headers={"X-User": "E012"}).json()
    n_e012 = next(n for n in notifs_e012 if n["decision_id"] == "B008")
    db_client.post(
        f"/api/notifications/{n_e012['notification_id']}/transition",
        headers={"X-User": "E012"},
        json={"to": "Acknowledged"},
    )

    notifs_e030 = db_client.get("/api/notifications", headers={"X-User": "E030"}).json()
    n_e030 = next(n for n in notifs_e030 if n["decision_id"] == "B008" and n["recipient_id"] == "E030")
    r_blk = db_client.post(
        f"/api/notifications/{n_e030['notification_id']}/transition",
        headers={"X-User": "E030"},
        json={"to": "Blocked", "note": "waiting on vendor"},
    )
    assert r_blk.status_code == 200

    conn = connect(str(db_env))
    audits = repo.list_audit(conn, decision_id="B008")
    conn.close()
    assert any(a["event"] == "escalation_flagged" for a in audits)

    # Process B010 reversal -> E012's B008 action becomes ReviewRequired
    db_client.post("/api/decisions/B010/process", headers={"X-User": "E030"})
    notifs_e012_after = db_client.get("/api/notifications", headers={"X-User": "E012"}).json()
    corr = next(n for n in notifs_e012_after if n["decision_id"] == "B010" and n["kind"] == "correction")

    # E012 acknowledges correction -> loop closure sets B008's ReviewRequired to Withdrawn
    db_client.post(
        f"/api/notifications/{corr['notification_id']}/transition",
        headers={"X-User": "E012"},
        json={"to": "Acknowledged"},
    )
    conn = connect(str(db_env))
    orig_after = repo.get_notification(conn, n_e012["notification_id"])
    conn.close()
    assert orig_after["status"] == "Withdrawn"


def test_api_jury_run_does_not_wipe_existing_state(db_client) -> None:
    db_client.post("/api/import", headers={"X-User": "E001"})
    db_client.post("/api/decisions/B001/process", headers={"X-User": "E006"})

    r_jury = db_client.post(
        "/api/jury/run",
        headers={"X-User": "E001"},
        json={
            "rows": [
                {
                    "decision_id": "J101",
                    "timestamp": "2026-10-15 10:00:00",
                    "program_id": "P001",
                    "root_work_id": "W001",
                    "decider_id": "E003",
                    "decision_type": "Reschedule",
                    "status": "Draft",
                    "visibility": "Internal",
                    "decision_text": "Reschedule: Scope for program 01; shift by 2 days.",
                },
                {
                    "decision_id": "J102",
                    "timestamp": "2026-10-15 11:00:00",
                    "program_id": "P002",
                    "root_work_id": "W011",
                    "decider_id": "E002",
                    "decision_type": "Cancel",
                    "status": "Approved",
                    "visibility": "Internal",
                    "decision_text": "Cancel: Scope for program 02; cancel program.",
                },
            ]
        },
    )
    assert r_jury.status_code == 200
    body = r_jury.json()
    assert len(body["results"]) == 2
    assert body["results"][0]["affected_work"] == []  # Draft
    assert "W011" in body["results"][1]["affected_work"]
    assert "J102,Approved" in body["csv"]

    # Existing B001 state is still intact (6 Internal-visible items for E006; W010 is Confidential)
    r_b001 = db_client.get("/api/decisions/B001", headers={"X-User": "E006"})
    assert r_b001.status_code == 200
    assert len(r_b001.json()["impacts"]) == 6
