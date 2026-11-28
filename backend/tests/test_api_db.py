"""Tests for SQLite persistence, repo layer, and import endpoint (Prompt 3)."""
from __future__ import annotations

import io
import json
import sqlite3
from pathlib import Path

import openpyxl
import pytest
from fastapi import APIRouter, Depends
from fastapi.testclient import TestClient

from app import db, repo
from app.db import connect
from app.services.auth import require_user

FIXTURES_DIR = Path(__file__).resolve().parents[2] / "contracts" / "fixtures"
DEFAULT_WORKBOOK = Path(__file__).resolve().parents[2] / "data" / "PS02_Ripple_Effect.xlsx"


def test_schema_tables_exist(db_env):
    """All 10 tables plus counters table exist in the schema."""
    conn = connect(str(db_env))
    cur = conn.execute("SELECT name FROM sqlite_master WHERE type='table'")
    tables = {row[0] for row in cur.fetchall()}
    expected = {
        "employees",
        "work_items",
        "dependencies",
        "decisions",
        "decision_impacts",
        "decision_excluded",
        "notifications",
        "action_logs",
        "audit_logs",
        "review_queue",
        "counters",
    }
    assert expected.issubset(tables), f"Missing tables: {expected - tables}"
    conn.close()


def test_audit_is_append_only(db_env):
    """Triggers prevent UPDATE and DELETE on audit_logs."""
    conn = connect(str(db_env))
    repo.append_audit(conn, "B001", "decision_received", "E006", {"test": 1})

    # UPDATE should abort
    with pytest.raises(sqlite3.DatabaseError, match="append-only"):
        conn.execute("UPDATE audit_logs SET event = 'tampered' WHERE decision_id = 'B001'")

    # DELETE should abort
    with pytest.raises(sqlite3.DatabaseError, match="append-only"):
        conn.execute("DELETE FROM audit_logs WHERE decision_id = 'B001'")

    conn.close()


def test_notification_idempotency_key_unique(db_env):
    """Duplicate idempotency_key returns False and does not insert duplicate rows."""
    conn = connect(str(db_env))
    cur = conn.execute("SELECT count(*) FROM notifications")
    before = cur.fetchone()[0]

    ins1 = repo.insert_notification(
        conn=conn,
        notification_id="N9998",
        decision_id="B001",
        recipient_id="E006",
        kind="action",
        work_ids=["W002"],
        status="Pending",
        content={"msg": "hello"},
        idempotency_key="key_12345",
    )
    assert ins1 is True

    ins2 = repo.insert_notification(
        conn=conn,
        notification_id="N9999",
        decision_id="B001",
        recipient_id="E006",
        kind="action",
        work_ids=["W002"],
        status="Pending",
        content={"msg": "hello again"},
        idempotency_key="key_12345",
    )
    assert ins2 is False

    cur = conn.execute("SELECT count(*) FROM notifications")
    after = cur.fetchone()[0]
    assert after == before + 1
    conn.close()


def test_import_counts(db_client, db_env):
    """POST /api/import returns 200 with fixture counts and populates DB."""
    resp = db_client.post("/api/import", headers={"X-User": "E001"})
    assert resp.status_code == 200
    data = resp.json()
    assert data["ok"] is True

    expected_report = json.loads((FIXTURES_DIR / "import_report.json").read_text())
    assert data["counts"] == expected_report["counts"]

    conn = connect(str(db_env))
    assert len(repo.list_employees(conn)) == 30
    assert len(repo.list_work_items(conn)) == 120
    assert len(repo.list_dependencies(conn)) == 132

    decs = repo.list_decisions(conn)
    assert len(decs) == 60
    approved = [d for d in decs if d["status"] == "Approved"]
    drafts = [d for d in decs if d["status"] == "Draft"]
    assert len(approved) == 54
    assert len(drafts) == 6

    for d in decs:
        assert d["processed"] == 0
        assert d["imported_status"] == d["status"]
    conn.close()


def test_import_twice_identical(db_client, db_env):
    """Running import twice leaves the database in the exact same state."""
    db_client.post("/api/import", headers={"X-User": "E001"})
    conn = connect(str(db_env))

    decs1 = [tuple(d.values()) for d in repo.list_decisions(conn)]
    cur = conn.execute("SELECT count(*) FROM audit_logs")
    audit_count1 = cur.fetchone()[0]
    conn.close()

    db_client.post("/api/import", headers={"X-User": "E001"})
    conn = connect(str(db_env))
    decs2 = [tuple(d.values()) for d in repo.list_decisions(conn)]
    cur = conn.execute("SELECT count(*) FROM audit_logs")
    audit_count2 = cur.fetchone()[0]
    conn.close()

    assert decs1 == decs2
    assert audit_count1 == 0
    assert audit_count2 == 0


def test_import_blocked_returns_422(db_client, db_env):
    """Broken workbook with invalid dependency reference returns 422 and keeps DB unchanged."""
    # Read initial counts
    conn = connect(str(db_env))
    init_emp_count = len(repo.list_employees(conn))
    init_dec_count = len(repo.list_decisions(conn))
    conn.close()

    # Create a corrupted workbook in memory
    wb = openpyxl.load_workbook(DEFAULT_WORKBOOK)
    ws = wb["Dependencies"]
    # Change first row prerequisite to W999
    ws.cell(row=2, column=2, value="W999")
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)

    files = {"file": ("corrupted.xlsx", buf.getvalue(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")}
    resp = db_client.post("/api/import", files=files, headers={"X-User": "E001"})
    assert resp.status_code == 422
    body = resp.json()
    assert body["error"]["code"] == "validation_error"
    assert len(body["error"]["details"]["issues"]) > 0

    # Verify DB unchanged
    conn = connect(str(db_env))
    assert len(repo.list_employees(conn)) == init_emp_count
    assert len(repo.list_decisions(conn)) == init_dec_count
    conn.close()


def test_reverses_id_none_not_nan(db_client, db_env):
    """B001 reverses_id is None, B010 reverses_id is 'B008'."""
    db_client.post("/api/import", headers={"X-User": "E001"})
    conn = connect(str(db_env))

    b001 = repo.get_decision(conn, "B001")
    assert b001 is not None
    assert b001["reverses_id"] is None

    b010 = repo.get_decision(conn, "B010")
    assert b010 is not None
    assert b010["reverses_id"] == "B008"
    conn.close()


def test_employees_from_db_and_auth(db_client):
    """GET /api/employees returns 30 from DB, auth validates known/unknown employees."""
    r = db_client.get("/api/employees")
    assert r.status_code == 200
    assert len(r.json()) == 30

    # Protected probe
    from app.main import create_app
    app = create_app()
    probe_router = APIRouter()

    @probe_router.get("/api/_db_probe")
    def _probe():
        return {"ok": 1}

    app.include_router(probe_router, dependencies=[Depends(require_user)])
    tc = TestClient(app)

    # Valid user
    assert tc.get("/api/_db_probe", headers={"X-User": "E012"}).status_code == 200
    # Invalid user
    assert tc.get("/api/_db_probe", headers={"X-User": "NOPE"}).status_code == 401


def test_mock_mode_creates_no_db(tmp_path, monkeypatch):
    """When MOCK_API=1, app initialization touches no SQLite database."""
    target_db = tmp_path / "mock_should_not_exist.db"
    monkeypatch.setenv("MOCK_API", "1")
    monkeypatch.setenv("DB_PATH", str(target_db))

    from app.main import create_app
    app = create_app()
    tc = TestClient(app)

    resp = tc.get("/api/health")
    assert resp.status_code == 200

    resp = tc.get("/api/employees")
    assert resp.status_code == 200

    assert not target_db.exists(), "DB file was created in mock mode!"
