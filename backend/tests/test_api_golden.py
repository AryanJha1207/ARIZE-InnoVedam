"""Golden tests: parity with reference engine across decisions, actions, reversals, audits (Prompt 8)."""
from __future__ import annotations

import json
from collections import Counter
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app import repo
from app.db import connect
from tests.helpers_api import engine_baseline


@pytest.fixture(autouse=True)
def setup_db(db_client):
    """Seed database with imported workbook data and full replay."""
    db_client.post("/api/import", headers={"X-User": "E001"})
    db_client.post("/api/replay", headers={"X-User": "E001"}, json={"split": "all"})


def test_headline_golden_numbers(db_client, db_env):
    """Headline golden numbers match expected baseline:

    - 54 approved processed, 6 draft held with 0 notifications.
    - 202 total actions (183 Pending + 19 Withdrawn).
    - 28 redacted actions.
    - 19 corrections (5 redacted).
    - 33 total redacted notifications.
    """
    baseline = engine_baseline()

    conn = connect(str(db_env))
    all_decisions = repo.list_decisions(conn)
    all_notifs = repo.list_notifications(conn)
    all_audits = repo.list_audit(conn)
    conn.close()

    # Decisions
    processed_approved = [d for d in all_decisions if d["processed"] == 1]
    drafts = [d for d in all_decisions if d["status"] == "Draft"]
    assert len(processed_approved) == 54
    assert len(drafts) == 6

    # Drafts have zero notifications
    draft_ids = {d["decision_id"] for d in drafts}
    draft_notifs = [n for n in all_notifs if n["decision_id"] in draft_ids]
    assert len(draft_notifs) == 0

    # Actions vs corrections
    actions = [n for n in all_notifs if n["kind"] == "action"]
    corrections = [n for n in all_notifs if n["kind"] == "correction"]
    assert len(actions) == 202
    assert len(corrections) == 19

    actions_pending = [n for n in actions if n["status"] == "Pending"]
    actions_withdrawn = [n for n in actions if n["status"] == "Withdrawn"]
    assert len(actions_pending) == 183
    assert len(actions_withdrawn) == 19

    actions_redacted = [n for n in actions if n.get("content", {}).get("redacted", False)]
    assert len(actions_redacted) == 28

    corrections_redacted = [n for n in corrections if n.get("content", {}).get("redacted", False)]
    assert len(corrections_redacted) == 5

    total_redacted = [n for n in all_notifs if n.get("content", {}).get("redacted", False)]
    assert len(total_redacted) == 33

    # Audits
    api_audit_counter = Counter(a["event"] for a in all_audits)
    assert len(all_audits) == baseline["audit_total"]
    assert api_audit_counter == baseline["audit_counter"]


def test_per_decision_parity(db_client, db_env):
    """Every approved decision's impact work-id set, recipient set, and per-recipient redactions match engine."""
    baseline = engine_baseline()
    per_decision = baseline["per_decision"]

    conn = connect(str(db_env))
    for did, exp in per_decision.items():
        if exp["status"] == "Draft":
            continue

        d_row = repo.get_decision(conn, did)
        assert d_row is not None
        assert d_row["processed"] == 1

        # Impacts
        db_impacts = repo.load_impact(conn, did)
        act_work_ids = {i.work_id for i in db_impacts}
        assert act_work_ids == exp["items"], f"Impact work-ids mismatch for {did}"

        # Notifications
        db_notifs = repo.list_notifications(conn, decision_id=did)
        act_recipients = {n["recipient_id"] for n in db_notifs}
        assert act_recipients == exp["recipients"], f"Recipients mismatch for {did}"

        # Redaction flags
        act_redactions = {n["recipient_id"]: n.get("content", {}).get("redacted", False) for n in db_notifs}
        assert act_redactions == exp["redacted_flags"], f"Redaction flag mismatch for {did}"
    conn.close()


def test_reversal_parity(db_client, db_env):
    """Each reversal's recipients == target's recipients; 19 Withdrawn rows correspond to 19 corrections' supersedes_id."""
    conn = connect(str(db_env))
    reversals = [d for d in repo.list_decisions(conn) if d.get("decision_type") == "Reverse"]
    assert len(reversals) == 6

    withdrawn_notif_ids = {n["notification_id"] for n in repo.list_notifications(conn, status="Withdrawn")}
    assert len(withdrawn_notif_ids) == 19

    supersedes_ids = set()
    for rev in reversals:
        rev_id = rev["decision_id"]
        target_id = rev["reverses_id"]
        assert target_id is not None

        target_notifs = repo.list_notifications(conn, decision_id=target_id, kind="action")
        rev_corrections = repo.list_notifications(conn, decision_id=rev_id, kind="correction")

        # Recipients equal
        assert {n["recipient_id"] for n in target_notifs} == {c["recipient_id"] for c in rev_corrections}

        for c in rev_corrections:
            assert c["supersedes_id"] in withdrawn_notif_ids
            supersedes_ids.add(c["supersedes_id"])

    assert supersedes_ids == withdrawn_notif_ids
    conn.close()


def test_p008_story_fixture_parity(db_client, db_env):
    """Structural comparison of P008 story before and after reversal against fixtures."""
    # Reset to verify isolated P008 flow
    db_client.post("/api/reset", headers={"X-User": "E001"})

    # 1. Process B008
    r_b008 = db_client.post("/api/decisions/B008/process", headers={"X-User": "E030"})
    assert r_b008.status_code == 200

    # Notifications before reversal
    r_notifs_before = db_client.get("/api/notifications?decision_id=B008&mine=false", headers={"X-User": "E030"})
    assert r_notifs_before.status_code == 200
    fx_before = json.loads((Path(__file__).resolve().parents[2] / "contracts" / "fixtures" / "notifications_B008_before_reversal.json").read_text())
    assert len(r_notifs_before.json()) == len(fx_before)

    # Internal viewer E012 view of B008
    r_b008_e012 = db_client.get("/api/decisions/B008", headers={"X-User": "E012"})
    assert r_b008_e012.status_code == 200
    fx_e012 = json.loads((Path(__file__).resolve().parents[2] / "contracts" / "fixtures" / "decision_detail_B008_internal_viewer_E012.json").read_text())
    assert r_b008_e012.json()["visibility"] == fx_e012["visibility"]
    assert r_b008_e012.json()["decision_text"] == "Confidential decision"

    # 2. Process B010 (reversal)
    r_b010 = db_client.post("/api/decisions/B010/process", headers={"X-User": "E030"})
    assert r_b010.status_code == 200
    fx_b010 = json.loads((Path(__file__).resolve().parents[2] / "contracts" / "fixtures" / "decision_detail_B010_reversal_E030.json").read_text())
    assert r_b010.json()["reverses_id"] == "B008"
    assert len(r_b010.json()["impacts"]) == len(fx_b010["impacts"])
    assert len(r_b010.json()["notifications"]) == len(fx_b010["notifications"])

    # B008 after reversal
    r_b008_after = db_client.get("/api/decisions/B008", headers={"X-User": "E030"})
    assert r_b008_after.status_code == 200
    assert r_b008_after.json()["status"] == "Reversed"
    assert r_b008_after.json()["reversed_by"] == "B010"
