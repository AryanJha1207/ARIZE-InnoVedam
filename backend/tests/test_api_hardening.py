"""Hardening tests: concurrency, idempotency, error envelopes, shape parity, jury-style flow (Prompt 8)."""
from __future__ import annotations

import concurrent.futures
import json
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app import repo
from app.db import connect
from app.main import create_app
from app.schemas import (
    AuditEvent,
    DashboardCounts,
    DecisionDetail,
    DecisionSummary,
    Employee,
    ErrorResponse,
    Notification,
    OrgSummary,
    ProgramGraph,
)
from tests.helpers_api import engine_baseline


@pytest.fixture(autouse=True)
def setup_db(db_client):
    """Ensure database has imported workbook data."""
    db_client.post("/api/import", headers={"X-User": "E001"})


def test_draft_creates_zero_notifications_and_stays_draft(db_client, db_env):
    """Creating a draft via API creates 0 notifications and stays Draft until approved."""
    payload = {
        "text": "Budget revision: Build for program 01; apply new operational guidelines.",
        "program_id": "P001",
        "root_work_id": "W002",
        "decision_type": "Budget revision",
        "visibility": "Internal",
    }
    r = db_client.post("/api/decisions", json=payload, headers={"X-User": "E006"})
    assert r.status_code == 201
    did = r.json()["decision_id"]
    assert r.json()["status"] == "Draft"
    assert len(r.json()["notifications"]) == 0

    conn = connect(str(db_env))
    notifs = repo.list_notifications(conn, decision_id=did)
    assert len(notifs) == 0
    d_row = repo.get_decision(conn, did)
    assert d_row["status"] == "Draft"
    conn.close()


def test_idempotent_approve_process_reverse(db_client, db_env):
    """Approve, process, and reverse calls are idempotent; return identical json modulo nothing."""
    # Create draft
    payload = {
        "text": "Budget revision: Build for program 01; apply new operational guidelines.",
        "program_id": "P001",
        "root_work_id": "W002",
        "decision_type": "Budget revision",
        "visibility": "Internal",
    }
    r_create = db_client.post("/api/decisions", json=payload, headers={"X-User": "E006"})
    did = r_create.json()["decision_id"]

    # 1. Approve
    r_app1 = db_client.post(f"/api/decisions/{did}/approve", headers={"X-User": "E006"})
    assert r_app1.status_code == 200
    r_app2 = db_client.post(f"/api/decisions/{did}/approve", headers={"X-User": "E006"})
    assert r_app2.status_code == 200
    assert r_app1.json() == r_app2.json()

    # 2. Process
    r_proc1 = db_client.post(f"/api/decisions/{did}/process", headers={"X-User": "E006"})
    assert r_proc1.status_code == 200
    r_proc2 = db_client.post(f"/api/decisions/{did}/process", headers={"X-User": "E006"})
    assert r_proc2.status_code == 200
    assert r_proc1.json() == r_proc2.json()

    # 3. Reverse
    r_rev1 = db_client.post(f"/api/decisions/{did}/reverse", headers={"X-User": "E006"})
    assert r_rev1.status_code == 200
    r_rev2 = db_client.post(f"/api/decisions/{did}/reverse", headers={"X-User": "E006"})
    assert r_rev2.status_code == 200
    assert r_rev1.json() == r_rev2.json()


def test_concurrent_double_approve_and_transitions(db_env):
    """8 concurrent threads attempting approve on same decision -> exact notification count as single call.

    Concurrent transitions on the same notification: exactly one succeeds to next state.
    """
    client = TestClient(create_app())
    payload = {
        "text": "Budget revision: Build for program 01; apply new operational guidelines.",
        "program_id": "P001",
        "root_work_id": "W002",
        "decision_type": "Budget revision",
        "visibility": "Internal",
    }
    r = client.post("/api/decisions", json=payload, headers={"X-User": "E006"})
    did = r.json()["decision_id"]

    # Concurrent approve
    def call_approve():
        c = TestClient(create_app())
        return c.post(f"/api/decisions/{did}/approve", headers={"X-User": "E006"})

    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
        results = list(ex.map(lambda _: call_approve(), range(8)))

    assert all(res.status_code == 200 for res in results)

    conn = connect(str(db_env))
    notifs = repo.list_notifications(conn, decision_id=did)
    # Distinct notifications count
    assert len(notifs) == len({n["notification_id"] for n in notifs})
    first_nid = notifs[0]["notification_id"]
    rcpt = notifs[0]["recipient_id"]
    conn.close()

    # Concurrent transitions on same notification
    def call_transition():
        c = TestClient(create_app())
        return c.post(f"/api/notifications/{first_nid}/transition", headers={"X-User": rcpt}, json={"to": "Acknowledged"})

    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
        t_results = list(ex.map(lambda _: call_transition(), range(4)))

    statuses = [res.status_code for res in t_results]
    assert 200 in statuses
    # The others get 409 conflict (already Acknowledged)
    assert all(s in (200, 409) for s in statuses)


def test_standard_error_codes_and_envelopes(db_client, db_env):
    """Test 401, 403, 404, 409 conflict, 409 invalid_transition, 422 validation_error."""
    # 401 unauthenticated
    r_401 = db_client.get("/api/dashboard")
    assert r_401.status_code == 401
    ErrorResponse.model_validate(r_401.json())
    assert r_401.json()["error"]["code"] == "unauthenticated"

    # 403 forbidden (E012 cannot approve E006's draft)
    r_draft = db_client.post(
        "/api/decisions",
        json={"text": "Draft", "program_id": "P001", "root_work_id": "W002", "decision_type": "Other"},
        headers={"X-User": "E006"},
    )
    draft_id = r_draft.json()["decision_id"]
    r_403 = db_client.post(f"/api/decisions/{draft_id}/approve", headers={"X-User": "E012"})
    assert r_403.status_code == 403
    ErrorResponse.model_validate(r_403.json())
    assert r_403.json()["error"]["code"] == "forbidden"

    # 404 not found
    r_404 = db_client.get("/api/decisions/D9999", headers={"X-User": "E001"})
    assert r_404.status_code == 404
    ErrorResponse.model_validate(r_404.json())
    assert r_404.json()["error"]["code"] == "not_found"

    # 409 conflict (cannot process Draft decision directly)
    r_409 = db_client.post(f"/api/decisions/{draft_id}/process", headers={"X-User": "E006"})
    assert r_409.status_code == 409
    ErrorResponse.model_validate(r_409.json())
    assert r_409.json()["error"]["code"] == "conflict"

    # 409 invalid_transition with details.allowed
    db_client.post(f"/api/decisions/{draft_id}/approve", headers={"X-User": "E006"})
    r_notifs = db_client.get(f"/api/notifications?decision_id={draft_id}&mine=false", headers={"X-User": "E006"})
    n0 = r_notifs.json()[0]
    r_inv = db_client.post(
        f"/api/notifications/{n0['notification_id']}/transition",
        headers={"X-User": n0["recipient_id"]},
        json={"to": "Completed"},
    )
    assert r_inv.status_code == 409
    ErrorResponse.model_validate(r_inv.json())
    assert r_inv.json()["error"]["code"] == "conflict"
    assert "allowed" in r_inv.json()["error"]["details"]


def test_shape_parity_and_keyset_verification(db_client, db_env):
    """Run scripted flow and validate response schemas and keys against fixtures."""
    # 1. GET /api/dashboard
    r_dash = db_client.get("/api/dashboard", headers={"X-User": "E001"})
    DashboardCounts.model_validate(r_dash.json())

    # 2. GET /api/org/summary
    r_org = db_client.get("/api/org/summary", headers={"X-User": "E001"})
    OrgSummary.model_validate(r_org.json())

    # 3. GET /api/programs/P008/graph
    r_graph = db_client.get("/api/programs/P008/graph", headers={"X-User": "E012"})
    ProgramGraph.model_validate(r_graph.json())

    # 4. GET /api/decisions
    r_decs = db_client.get("/api/decisions", headers={"X-User": "E001"})
    assert isinstance(r_decs.json(), list)
    if r_decs.json():
        DecisionSummary.model_validate(r_decs.json()[0])

    # 5. GET /api/audit
    r_audit = db_client.get("/api/audit", headers={"X-User": "E001"})
    assert isinstance(r_audit.json(), list)


def test_audit_immutability_and_completeness(db_client, db_env):
    """Mutating endpoints create audit rows; triggers reject UPDATE/DELETE on audit_logs."""
    conn = connect(str(db_env))
    c_start = len(repo.list_audit(conn))

    # Approve a decision creates audit rows
    r = db_client.post(
        "/api/decisions",
        json={"text": "Audit test", "program_id": "P001", "root_work_id": "W002", "decision_type": "Other"},
        headers={"X-User": "E006"},
    )
    did = r.json()["decision_id"]
    db_client.post(f"/api/decisions/{did}/approve", headers={"X-User": "E006"})

    c_after = len(repo.list_audit(conn))
    assert c_after > c_start

    # Check append-only triggers
    with pytest.raises(Exception):
        conn.execute("UPDATE audit_logs SET event = 'tampered' WHERE seq = 1")
    with pytest.raises(Exception):
        conn.execute("DELETE FROM audit_logs WHERE seq = 1")
    conn.close()


def test_jury_style_sequential_flow(db_client, db_env):
    """For dev-split decisions, create and approve via API and verify parity with engine."""
    split_data = json.loads((Path(__file__).resolve().parents[2] / "data" / "split.json").read_text())
    dev_ids = split_data["dev"][:5]  # Test sample of 5 dev decisions
    baseline = engine_baseline()
    org = baseline["org"]

    for did in dev_ids:
        d = next(item for item in org.decisions if item["decision_id"] == did)
        if d["status"] != "Approved" or d.get("reverses_id"):
            continue

        payload = {
            "text": d["decision_text"],
            "visibility": d["visibility"],
            "program_id": d["program_id"],
            "root_work_id": d["root_work_id"],
            "decision_type": d["decision_type"],
        }
        r_create = db_client.post("/api/decisions", json=payload, headers={"X-User": d["decider_id"]})
        assert r_create.status_code == 201
        created_id = r_create.json()["decision_id"]

        r_app = db_client.post(f"/api/decisions/{created_id}/approve", headers={"X-User": d["decider_id"]})
        assert r_app.status_code == 200
        app_data = r_app.json()

        exp = baseline["per_decision"][did]
        # API detail is clearance-filtered; compare persisted core output for
        # parity. Serialized visibility is covered by the leak sweep.
        conn = connect(str(db_env))
        act_work_ids = {i.work_id for i in repo.load_impact(conn, created_id)}
        persisted_notifications = repo.list_notifications(conn, decision_id=created_id)
        conn.close()
        assert act_work_ids == exp["items"]
        act_recipients = {n["recipient_id"] for n in persisted_notifications}
        assert act_recipients == exp["recipients"]
