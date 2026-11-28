"""Integration tests for decisions API and restricted views (Prompt 4)."""
from __future__ import annotations

import json
import sqlite3

import pytest

from app import repo
from app.db import connect
from app.schemas import CreateDecisionRequest, DecisionDetail
from app.services.decisions import get_decision_detail


@pytest.fixture(autouse=True)
def seed_data(db_client):
    """Ensure database is seeded before decisions tests."""
    db_client.post("/api/import", headers={"X-User": "E001"})


def test_list_ordered_and_filtered(db_client):
    """GET /api/decisions returns 60 rows ordered by timestamp, supports filtering."""
    # List all
    r = db_client.get("/api/decisions", headers={"X-User": "E030"})
    assert r.status_code == 200
    data = r.json()
    assert len(data) == 60

    # Verify timestamps are sorted ascending
    ts_list = [d["timestamp"] for d in data]
    assert ts_list == sorted(ts_list)

    # Filter by status=Draft
    r_draft = db_client.get("/api/decisions?status=Draft", headers={"X-User": "E030"})
    assert r_draft.status_code == 200
    drafts = r_draft.json()
    assert len(drafts) == 6
    for d in drafts:
        assert d["status"] == "Draft"

    # Filter by program_id=P008
    r_p008 = db_client.get("/api/decisions?program_id=P008", headers={"X-User": "E030"})
    assert r_p008.status_code == 200
    p008_list = r_p008.json()
    assert len(p008_list) > 0
    for d in p008_list:
        assert d["program_id"] == "P008"


def test_list_restricted_for_internal_viewer(db_client):
    """As internal viewer E012, confidential decisions are redacted."""
    r = db_client.get("/api/decisions", headers={"X-User": "E012"})
    assert r.status_code == 200
    data = r.json()
    for d in data:
        if d["visibility"] == "Confidential":
            assert d["decision_text"] == "Confidential decision"
            assert d["decision_type"] == "Other"
            assert d["decider_id"] == "REDACTED"
            assert d["root_work_id"] == "REDACTED"
        else:
            assert d["decision_text"] != "Confidential decision"
            assert d["decider_id"] != "REDACTED"


def test_detail_unknown_404_and_requires_auth_401(db_client):
    """Unknown decision returns 404, missing auth returns 401."""
    # Unknown 404
    r_404 = db_client.get("/api/decisions/B9999", headers={"X-User": "E001"})
    assert r_404.status_code == 404
    assert r_404.json()["error"]["code"] == "not_found"

    # Missing auth 401
    r_401 = db_client.get("/api/decisions/B001")
    assert r_401.status_code == 401
    assert r_401.json()["error"]["code"] == "unauthenticated"


def test_create_draft_creates_no_notifications(db_client, db_env):
    """POST /api/decisions creates Draft with zero notifications and impacts."""
    conn = connect(str(db_env))
    # E030 is owner of W080 with Confidential clearance
    e030 = repo.get_employee(conn, "E030")
    assert e030 is not None and e030.clearance == "Confidential"
    conn.close()

    payload = {
        "text": "Suspend: Security review for program 08; move milestone by 5 working days.",
    }
    r = db_client.post("/api/decisions", json=payload, headers={"X-User": "E030"})
    assert r.status_code == 201
    data = r.json()
    assert data["status"] == "Draft"
    assert data["decision_id"].startswith("D")
    assert data["notifications"] == []
    assert data["impacts"] == []
    assert "Draft" in (data.get("note") or "")

    conn = connect(str(db_env))
    notifs = repo.list_notifications(conn, decision_id=data["decision_id"])
    assert len(notifs) == 0

    audit = repo.list_audit(conn, decision_id=data["decision_id"])
    events = [a["event"] for a in audit]
    assert "decision_received" in events
    assert "interpretation_validated" in events
    conn.close()


def test_create_needs_clarification(db_client):
    """Ambiguous text returns 422 needs_clarification; structured overrides succeed with 201."""
    ambiguous = {"text": "We should delay things"}
    r = db_client.post("/api/decisions", json=ambiguous, headers={"X-User": "E001"})
    assert r.status_code == 422
    body = r.json()
    assert body["error"]["code"] == "needs_clarification"
    assert len(body["error"]["details"]["questions"]) > 0

    # Retry with structured overrides
    resolved = {
        "text": "We should delay things",
        "program_id": "P001",
        "root_work_id": "W001",
        "decision_type": "Reschedule",
    }
    r2 = db_client.post("/api/decisions", json=resolved, headers={"X-User": "E001"})
    assert r2.status_code == 201
    assert r2.json()["decision_id"].startswith("D")
    assert r2.json()["status"] == "Draft"


def test_interpreter_internal_error_is_not_hidden_by_legacy_parser(db_client, db_env, monkeypatch):
    """Unexpected B3 faults propagate without persisting via a second parser."""
    def fail_interpret(*_args, **_kwargs):
        raise RuntimeError("interpreter regression")

    monkeypatch.setattr("app.services.decisions.interpret_text", fail_interpret)
    request = CreateDecisionRequest(
        text="Budget revision: Build for program 01; apply new operational guidelines.",
        program_id="P001",
        root_work_id="W002",
        decision_type="Budget revision",
        visibility="Internal",
    )
    conn = connect(str(db_env))
    viewer = repo.get_employee(conn, "E006")
    assert viewer is not None
    before = len(repo.list_decisions(conn))
    with pytest.raises(RuntimeError, match="interpreter regression"):
        from app.services.decisions import create_decision
        create_decision(conn, viewer, request)
    assert len(repo.list_decisions(conn)) == before
    assert not any(row["source"] == "ui" for row in repo.list_decisions(conn))
    conn.close()


def test_create_reversal_draft_uses_target_visibility(db_client):
    """Reversal draft inherits target's visibility."""
    # B008 is Confidential
    rev_payload = {
        "text": "Reverse B008 decision",
        "program_id": "P008",
        "root_work_id": "W080",
        "decision_type": "Reverse",
        "reverses_id": "B008",
    }
    r = db_client.post("/api/decisions", json=rev_payload, headers={"X-User": "E030"})
    assert r.status_code == 201
    assert r.json()["visibility"] == "Confidential"


def test_no_leak_internal_viewer(db_client, db_env):
    """Ensure no confidential strings or secrets leak to internal viewers."""
    conn = connect(str(db_env))
    conf_decisions = [
        d for d in repo.list_decisions(conn) if d["visibility"] == "Confidential"
    ][:5]

    internal_viewers = ["E012", "E001", "E003"]

    for d in conf_decisions:
        secret_text = d["decision_text"]
        decider = d["decider_id"]
        root = d["root_work_id"]

        for v_id in internal_viewers:
            viewer = repo.get_employee(conn, v_id)
            assert viewer.clearance == "Internal"

            r_detail = db_client.get(f"/api/decisions/{d['decision_id']}", headers={"X-User": v_id})
            assert r_detail.status_code == 200
            detail_str = json.dumps(r_detail.json())

            # secret decision text must NEVER appear
            assert secret_text not in detail_str

            # decider id should not appear unless viewer is the decider
            if v_id != decider:
                assert f'"{decider}"' not in detail_str

            # root work id should not appear unless viewer owns the root work item
            root_work = next((w for w in repo.list_work_items(conn) if w.work_id == root), None)
            if root_work and root_work.owner_id != v_id:
                assert f'"{root}"' not in detail_str

    conn.close()


def test_get_decision_detail_signature(db_env):
    """Frozen signature get_decision_detail(decision_id, viewer_id) returns DecisionDetail."""
    detail = get_decision_detail("B008", "E012")
    assert isinstance(detail, DecisionDetail)
    assert detail.decision_id == "B008"
    assert detail.decision_text == "Confidential decision"
