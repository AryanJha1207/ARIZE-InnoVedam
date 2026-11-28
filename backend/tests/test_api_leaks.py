"""Exhaustive restricted-view sweep across Internal employees and Confidential decisions (Prompt 8)."""
from __future__ import annotations

import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app import repo
from app.db import connect
from app.main import create_app


@pytest.fixture(scope="module")
def leaked_test_client(tmp_path_factory, monkeypatch_module=None):
    """Module-scoped client with a fully replayed DB."""
    p = tmp_path_factory.mktemp("leak_db") / "leak.db"
    conn = connect(str(p))
    from app.db import init_db
    from app.services.importer import import_workbook
    from app.services import admin, orgcache
    init_db(conn)
    import_workbook(conn, None)
    admin.replay(conn, split="all")
    conn.close()

    import os
    os.environ["DB_PATH"] = str(p)
    os.environ.pop("MOCK_API", None)
    orgcache.invalidate()

    client = TestClient(create_app())
    yield client, p


def test_leak_sweep_internal_viewers_and_confidential_decisions(leaked_test_client):
    """Sweep Internal-clearance employees against Confidential decisions across all read endpoints.

    Asserts:
    - exact decision_text is absent;
    - decision_type is not revealed (is 'Other');
    - root_work_id absent unless owned; decider_id absent unless decider;
    - no owner_id/work_id of other people's items in impacts/notifications/path;
    - audit events have detail == {'redacted': True}.
    - Positive control: Confidential viewers DO see text/decider; >= 1 non-empty restricted detail inspected.
    """
    client, db_path = leaked_test_client
    conn = connect(str(db_path))
    employees = repo.list_employees(conn)
    decisions = repo.list_decisions(conn)
    programs = sorted(list({getattr(r, "program_id", r.get("program_id") if isinstance(r, dict) else "") for r in repo.list_work_items(conn) if getattr(r, "program_id", None)}))
    conn.close()

    internal_employees = [e for e in employees if (e.clearance if hasattr(e, "clearance") else e["clearance"]) == "Internal"]
    confidential_decisions = [d for d in decisions if (d.visibility if hasattr(d, "visibility") else d["visibility"]) == "Confidential"]

    assert len(internal_employees) == 21
    assert len(confidential_decisions) == 29

    # Track positive control checks
    non_empty_restricted_inspected = 0

    # 1. Sweep GET /api/decisions once per internal employee
    for emp in internal_employees:
        eid = emp.employee_id if hasattr(emp, "employee_id") else emp["employee_id"]
        r = client.get("/api/decisions", headers={"X-User": eid})
        assert r.status_code == 200
        summaries = r.json()
        for s in summaries:
            if s["visibility"] == "Confidential":
                assert s["decision_text"] == "Confidential decision"
                assert s["text"] == "Confidential decision"
                assert s["decision_type"] == "Other"
                assert s["decider_id"] == "REDACTED"
                assert s["root_work_id"] == "REDACTED"

    # 2. Sweep GET /api/programs/{p}/graph once per internal employee
    for emp in internal_employees:
        eid = emp.employee_id if hasattr(emp, "employee_id") else emp["employee_id"]
        for p in programs:
            r = client.get(f"/api/programs/{p}/graph", headers={"X-User": eid})
            assert r.status_code == 200
            g = r.json()
            for n in g["nodes"]:
                if n["visibility"] == "Confidential":
                    assert "[Restricted]" in n["label"]

    # 3. Sweep Confidential decisions for each Internal employee
    for dec in confidential_decisions:
        did = dec.decision_id if hasattr(dec, "decision_id") else dec["decision_id"]

        for emp in internal_employees:
            eid = emp.employee_id if hasattr(emp, "employee_id") else emp["employee_id"]

            # Detail
            r_detail = client.get(f"/api/decisions/{did}", headers={"X-User": eid})
            assert r_detail.status_code == 200
            detail = r_detail.json()

            # Plaintext checks
            assert detail["decision_text"] == "Confidential decision"
            assert detail["decision_type"] == "Other"
            assert detail["decider_id"] == "REDACTED"
            assert detail["root_work_id"] == "REDACTED"

            # Impacts: only items owned by viewer; path contains only [item.work_id]
            for item in detail.get("impacts", []):
                assert item["owner_id"] == eid
                assert item["path"] == [item["work_id"]]
                assert item["via_work_id"] is None
                assert "confidential" in item["reason"].lower()

            # Notifications in detail: only viewer's own
            for n in detail.get("notifications", []):
                assert n["recipient_id"] == eid

            # Recipients list in detail: subset of {eid}
            assert set(detail.get("recipients", [])) <= {eid}

            if detail.get("impacts") or detail.get("notifications"):
                non_empty_restricted_inspected += 1

            # Audit endpoint for this decision
            r_audit = client.get(f"/api/audit?decision_id={did}", headers={"X-User": eid})
            assert r_audit.status_code == 200
            audits = r_audit.json()
            for a in audits:
                assert a["detail"] == {"redacted": True}

            # Notifications list endpoint
            r_notifs = client.get(f"/api/notifications?mine=false&decision_id={did}", headers={"X-User": eid})
            assert r_notifs.status_code == 200
            notifs = r_notifs.json()
            assert all(n["recipient_id"] == eid for n in notifs)

    # Positive control 1: At least one restricted detail had items owned by the viewer
    assert non_empty_restricted_inspected > 0

    # Positive control 2: Confidential viewer E030 sees full text and true decision_type
    r_conf = client.get("/api/decisions/B008", headers={"X-User": "E030"})
    assert r_conf.status_code == 200
    conf_detail = r_conf.json()
    assert conf_detail["decision_text"] != "Confidential decision"
    assert conf_detail["decision_type"] == "Suspend"
    assert conf_detail["decider_id"] == "E030"
    assert len(conf_detail["recipients"]) > 1
