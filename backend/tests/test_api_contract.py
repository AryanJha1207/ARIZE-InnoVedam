"""Contract tests validating fixtures against Pydantic models and mock endpoints."""
from __future__ import annotations

import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from pydantic import TypeAdapter

from app.schemas import (
    AuditEvent,
    BenchmarkResult,
    DashboardCounts,
    DecisionDetail,
    DecisionSummary,
    Employee,
    ErrorResponse,
    ExplainResponse,
    ImportReport,
    InterpretResult,
    Notification,
    OrgSummary,
    ProgramGraph,
)

FIXTURES_DIR = Path(__file__).resolve().parents[2] / "contracts" / "fixtures"

# Map file prefixes to their expected Pydantic models / TypeAdapters
FIXTURE_MODELS: dict[str, Any] = {
    "employees": TypeAdapter(list[Employee]),
    "import_report": TypeAdapter(ImportReport),
    "org_summary": TypeAdapter(OrgSummary),
    "dashboard": TypeAdapter(DashboardCounts),
    "graph_": TypeAdapter(ProgramGraph),
    "interpret_": TypeAdapter(InterpretResult),
    "decision_detail_": TypeAdapter(DecisionDetail),
    "decision_preview_": TypeAdapter(DecisionDetail),
    "decisions_list_": TypeAdapter(list[DecisionSummary]),
    "explain_response": TypeAdapter(ExplainResponse),
    "notifications_": TypeAdapter(list[Notification]),
    "notification_transition_response": TypeAdapter(Notification),
    "error_": TypeAdapter(ErrorResponse),
    "audit_": TypeAdapter(list[AuditEvent]),
    "benchmark_": TypeAdapter(BenchmarkResult),
}


def _get_adapter_for_fixture(filename: str):
    for prefix, adapter in FIXTURE_MODELS.items():
        if filename.startswith(prefix):
            return adapter
    return None


def test_all_fixtures_have_a_model():
    """Every .json fixture file must match a key prefix in FIXTURE_MODELS."""
    fixture_files = list(FIXTURES_DIR.glob("*.json"))
    assert len(fixture_files) == 23, f"Expected 23 fixture files, found {len(fixture_files)}"
    for f in fixture_files:
        adapter = _get_adapter_for_fixture(f.name)
        assert adapter is not None, f"No model adapter found for fixture {f.name}"


@pytest.mark.parametrize("fixture_path", sorted(list(FIXTURES_DIR.glob("*.json"))), ids=lambda p: p.name)
def test_fixture_validates(fixture_path: Path):
    """Every fixture file validates against its Pydantic model."""
    adapter = _get_adapter_for_fixture(fixture_path.name)
    assert adapter is not None
    data = json.loads(fixture_path.read_text(encoding="utf-8"))
    validated = adapter.validate_python(data)
    assert validated is not None


@pytest.fixture()
def mock_client(monkeypatch):
    """Client running with MOCK_API=1."""
    monkeypatch.setenv("MOCK_API", "1")
    from app.main import create_app
    return TestClient(create_app())


def test_mock_mode_endpoints(mock_client):
    """Test all contract table endpoints in mock mode with X-User: E012."""
    headers = {"X-User": "E012"}

    # Public routes
    r = mock_client.get("/api/health")
    assert r.status_code == 200
    assert r.json() == {"ok": True}

    r = mock_client.get("/api/employees")
    assert r.status_code == 200
    TypeAdapter(list[Employee]).validate_python(r.json())

    # Protected without header -> 401
    r_unauth = mock_client.get("/api/dashboard")
    assert r_unauth.status_code == 401
    assert r_unauth.json()["error"]["code"] == "unauthenticated"

    # POST /api/import
    r = mock_client.post("/api/import", headers=headers)
    assert r.status_code == 200
    TypeAdapter(ImportReport).validate_python(r.json())

    # POST /api/replay
    r = mock_client.post("/api/replay", headers=headers)
    assert r.status_code == 200
    assert r.json() == {"processed": 54, "held_drafts": 6}

    # POST /api/reset
    r = mock_client.post("/api/reset", headers=headers)
    assert r.status_code == 200
    assert r.json() == {"ok": True}

    # GET /api/org/summary
    r = mock_client.get("/api/org/summary", headers=headers)
    assert r.status_code == 200
    TypeAdapter(OrgSummary).validate_python(r.json())

    # GET /api/dashboard
    r = mock_client.get("/api/dashboard", headers=headers)
    assert r.status_code == 200
    TypeAdapter(DashboardCounts).validate_python(r.json())

    # GET /api/programs/{p}/graph
    r = mock_client.get("/api/programs/P008/graph", headers=headers)
    assert r.status_code == 200
    TypeAdapter(ProgramGraph).validate_python(r.json())

    # POST /api/decisions/interpret
    r_clarify = mock_client.post("/api/decisions/interpret", json={"text": "no target"}, headers=headers)
    assert r_clarify.status_code == 200
    res_c = TypeAdapter(InterpretResult).validate_python(r_clarify.json())
    assert len(res_c.missing) > 0

    r_ok = mock_client.post("/api/decisions/interpret", json={"text": "program 08 suspend"}, headers=headers)
    assert r_ok.status_code == 200
    res_ok = TypeAdapter(InterpretResult).validate_python(r_ok.json())
    assert len(res_ok.missing) == 0

    # POST /api/decisions -> 201
    r_create = mock_client.post("/api/decisions", json={"text": "new"}, headers=headers)
    assert r_create.status_code == 201
    TypeAdapter(DecisionDetail).validate_python(r_create.json())

    # GET /api/decisions
    r = mock_client.get("/api/decisions", headers=headers)
    assert r.status_code == 200
    TypeAdapter(list[DecisionSummary]).validate_python(r.json())

    # GET /api/decisions/{id} variants
    r_b010 = mock_client.get("/api/decisions/B010", headers=headers)
    assert r_b010.status_code == 200
    TypeAdapter(DecisionDetail).validate_python(r_b010.json())

    r_b008_e030 = mock_client.get("/api/decisions/B008", headers={"X-User": "E030"})
    assert r_b008_e030.status_code == 200
    assert r_b008_e030.json()["status"] == "Reversed"

    r_draft = mock_client.get("/api/decisions/D001", headers=headers)
    assert r_draft.status_code == 200
    assert r_draft.json()["status"] == "Draft"

    r_fallback = mock_client.get("/api/decisions/B999", headers=headers)
    assert r_fallback.status_code == 200

    # GET /api/decisions/{id}/preview
    r = mock_client.get("/api/decisions/B008/preview", headers=headers)
    assert r.status_code == 200
    TypeAdapter(DecisionDetail).validate_python(r.json())

    # POST /api/decisions/{id}/approve & process
    r = mock_client.post("/api/decisions/B008/approve", headers=headers)
    assert r.status_code == 200
    TypeAdapter(DecisionDetail).validate_python(r.json())

    r = mock_client.post("/api/decisions/B008/process", headers=headers)
    assert r.status_code == 200
    TypeAdapter(DecisionDetail).validate_python(r.json())

    # POST /api/decisions/{id}/reverse & revise
    r = mock_client.post("/api/decisions/B008/reverse", headers=headers)
    assert r.status_code == 200
    TypeAdapter(DecisionDetail).validate_python(r.json())

    r = mock_client.post("/api/decisions/B008/revise", headers=headers)
    assert r.status_code == 200
    TypeAdapter(DecisionDetail).validate_python(r.json())

    # POST /api/decisions/{id}/explain
    r = mock_client.post("/api/decisions/B008/explain", headers=headers)
    assert r.status_code == 200
    TypeAdapter(ExplainResponse).validate_python(r.json())

    # GET /api/notifications
    r_notif_b008 = mock_client.get("/api/notifications?decision_id=B008", headers=headers)
    assert r_notif_b008.status_code == 200
    TypeAdapter(list[Notification]).validate_python(r_notif_b008.json())

    r_notif_mine = mock_client.get("/api/notifications", headers=headers)
    assert r_notif_mine.status_code == 200
    TypeAdapter(list[Notification]).validate_python(r_notif_mine.json())

    # POST /api/notifications/{id}/transition
    r = mock_client.post("/api/notifications/N0001/transition", json={"note": "ok"}, headers=headers)
    assert r.status_code == 200
    TypeAdapter(Notification).validate_python(r.json())

    # Mock triggers for error testing
    r_invalid = mock_client.post("/api/notifications/N0001/transition", json={"note": "__mock_invalid__"}, headers=headers)
    assert r_invalid.status_code == 409
    TypeAdapter(ErrorResponse).validate_python(r_invalid.json())

    r_forbidden = mock_client.post("/api/notifications/N0001/transition", json={"note": "__mock_forbidden__"}, headers=headers)
    assert r_forbidden.status_code == 403
    TypeAdapter(ErrorResponse).validate_python(r_forbidden.json())

    # POST /api/notifications/{id}/resolve
    r = mock_client.post("/api/notifications/N0001/resolve", headers=headers)
    assert r.status_code == 200
    TypeAdapter(Notification).validate_python(r.json())

    # GET /api/audit
    r = mock_client.get("/api/audit", headers={"X-User": "E030"})
    assert r.status_code == 200
    TypeAdapter(list[AuditEvent]).validate_python(r.json())

    # POST /api/benchmark/run
    r = mock_client.post("/api/benchmark/run", headers=headers)
    assert r.status_code == 200
    TypeAdapter(BenchmarkResult).validate_python(r.json())


def test_mock_does_not_mount_real_routers(mock_client):
    """In mock mode, GET /api/org/summary returns org_summary.json directly."""
    r = mock_client.get("/api/org/summary", headers={"X-User": "E012"})
    assert r.status_code == 200
    expected = json.loads((FIXTURES_DIR / "org_summary.json").read_text())
    assert r.json() == expected
