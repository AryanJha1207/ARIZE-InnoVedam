"""Mock mode service providing fixtures for all contract endpoints."""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Header, Query, Request
from fastapi.responses import JSONResponse

from app.schemas import Employee

FIXTURES_DIR = Path(__file__).resolve().parents[3] / "contracts" / "fixtures"

mock_public_router = APIRouter(prefix="/api")
mock_router = APIRouter(prefix="/api")


def fx(name: str) -> Any:
    """Load fixture JSON lazily."""
    path = FIXTURES_DIR / name
    if not path.exists():
        raise FileNotFoundError(f"Fixture {name} not found in {FIXTURES_DIR}")
    return json.loads(path.read_text(encoding="utf-8"))


def employees_by_id() -> dict[str, Employee]:
    """Return employee lookup dict from employees.json fixture."""
    data = fx("employees.json")
    return {item["employee_id"]: Employee.model_validate(item) for item in data}


# ============================================================================
# Public Endpoints
# ============================================================================

@mock_public_router.get("/health")
def mock_health():
    return JSONResponse(content={"ok": True}, status_code=200)


@mock_public_router.get("/employees")
def mock_employees():
    return JSONResponse(content=fx("employees.json"), status_code=200)


# ============================================================================
# Protected Endpoints (auth handled by dependency in main.py)
# ============================================================================

@mock_router.post("/import")
def mock_import():
    return JSONResponse(content=fx("import_report.json"), status_code=200)


@mock_router.post("/replay")
def mock_replay():
    return JSONResponse(content={"processed": 54, "held_drafts": 6}, status_code=200)


@mock_router.post("/reset")
def mock_reset():
    return JSONResponse(content={"ok": True}, status_code=200)


@mock_router.get("/org/summary")
def mock_org_summary():
    return JSONResponse(content=fx("org_summary.json"), status_code=200)


@mock_router.get("/dashboard")
def mock_dashboard():
    return JSONResponse(content=fx("dashboard.json"), status_code=200)


@mock_router.get("/programs/{program_id}/graph")
def mock_program_graph(program_id: str):
    return JSONResponse(content=fx("graph_P008_as_E012.json"), status_code=200)


# ----------------------------------------------------------------------------
# Decisions endpoints (declare static paths before parametrised ones)
# ----------------------------------------------------------------------------

@mock_router.post("/decisions/interpret")
async def mock_interpret(request: Request):
    try:
        body = await request.json()
    except Exception:
        body = {}
    text = str(body.get("text", "")).lower()
    if "program" not in text:
        return JSONResponse(content=fx("interpret_needs_clarification.json"), status_code=200)
    return JSONResponse(content=fx("interpret_ok.json"), status_code=200)


@mock_router.post("/decisions")
def mock_create_decision():
    return JSONResponse(content=fx("decision_detail_draft_created.json"), status_code=201)


@mock_router.get("/decisions")
def mock_list_decisions():
    return JSONResponse(content=fx("decisions_list_as_E012.json"), status_code=200)


@mock_router.get("/decisions/{decision_id}/preview")
def mock_decision_preview(decision_id: str):
    return JSONResponse(content=fx("decision_preview_draft.json"), status_code=200)


@mock_router.post("/decisions/{decision_id}/approve")
def mock_decision_approve(decision_id: str):
    return JSONResponse(content=fx("decision_detail_B008_decider_E030_after_reversal.json"), status_code=200)


@mock_router.post("/decisions/{decision_id}/process")
def mock_decision_process(decision_id: str):
    return JSONResponse(content=fx("decision_detail_B008_decider_E030_after_reversal.json"), status_code=200)


@mock_router.post("/decisions/{decision_id}/reverse")
def mock_decision_reverse(decision_id: str):
    return JSONResponse(content=fx("decision_detail_B010_reversal_E030.json"), status_code=200)


@mock_router.post("/decisions/{decision_id}/revise")
def mock_decision_revise(decision_id: str):
    return JSONResponse(content=fx("decision_detail_B010_reversal_E030.json"), status_code=200)


@mock_router.post("/decisions/{decision_id}/explain")
def mock_decision_explain(decision_id: str):
    return JSONResponse(content=fx("explain_response.json"), status_code=200)


@mock_router.get("/decisions/{decision_id}")
def mock_decision_detail(decision_id: str, x_user: str | None = Header(default=None, alias="X-User")):
    if decision_id == "B010":
        return JSONResponse(content=fx("decision_detail_B010_reversal_E030.json"), status_code=200)
    if decision_id == "B008" and x_user == "E030":
        return JSONResponse(content=fx("decision_detail_B008_decider_E030_after_reversal.json"), status_code=200)
    if decision_id.startswith("D"):
        return JSONResponse(content=fx("decision_detail_draft_created.json"), status_code=200)
    # Default fallback (never 404 on unknown IDs so UI keeps rendering)
    return JSONResponse(content=fx("decision_detail_B008_internal_viewer_E012.json"), status_code=200)


# ----------------------------------------------------------------------------
# Notifications endpoints
# ----------------------------------------------------------------------------

@mock_router.get("/notifications")
def mock_list_notifications(decision_id: str | None = Query(default=None)):
    if decision_id == "B008":
        return JSONResponse(content=fx("notifications_B008_before_reversal.json"), status_code=200)
    return JSONResponse(content=fx("notifications_mine_E012.json"), status_code=200)


@mock_router.post("/notifications/{notification_id}/transition")
async def mock_notification_transition(notification_id: str, request: Request):
    try:
        body = await request.json()
    except Exception:
        body = {}
    note = body.get("note", "")
    if note == "__mock_invalid__":
        return JSONResponse(content=fx("error_invalid_transition.json"), status_code=409)
    if note == "__mock_forbidden__":
        return JSONResponse(content=fx("error_forbidden.json"), status_code=403)
    return JSONResponse(content=fx("notification_transition_response.json"), status_code=200)


@mock_router.post("/notifications/{notification_id}/resolve")
def mock_notification_resolve(notification_id: str):
    return JSONResponse(content=fx("notification_transition_response.json"), status_code=200)


# ----------------------------------------------------------------------------
# Audit & Benchmark endpoints
# ----------------------------------------------------------------------------

@mock_router.get("/audit")
def mock_audit(x_user: str | None = Header(default=None, alias="X-User")):
    if x_user == "E030":
        return JSONResponse(content=fx("audit_B008_B010_as_decider.json"), status_code=200)
    return JSONResponse(content=fx("audit_B008_B010_as_E012.json"), status_code=200)


@mock_router.post("/benchmark/run")
def mock_benchmark_run():
    return JSONResponse(content=fx("benchmark_holdout_example.json"), status_code=200)
