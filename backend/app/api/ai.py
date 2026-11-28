"""FastAPI router for B3 AI endpoints: /api/decisions/interpret and /api/decisions/{id}/explain."""
from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Header, HTTPException

from app.interpret._compat import ExplainResponse, InterpretRequest, InterpretResult
from app.interpret.service import interpret_text
from app.llm.explain import explain_impact_with_source

router = APIRouter(prefix="/api", tags=["ai"])


def _get_active_org() -> Any:
    """Resolve active Org from B2's DB-backed orgcache."""
    from app import db
    from app.services import orgcache

    conn = db.connect()
    try:
        return orgcache.get_org(conn)
    finally:
        conn.close()


@router.post("/decisions/interpret", response_model=InterpretResult)
def interpret_decision(
    req: InterpretRequest,
    x_user: str | None = Header(default=None, alias="X-User"),
) -> InterpretResult:
    if not x_user:
        raise HTTPException(
            status_code=401,
            detail={
                "error": {
                    "code": "unauthenticated",
                    "message": "Missing X-User header.",
                    "details": {},
                }
            },
        )
    org = _get_active_org()
    return interpret_text(req.text, org, visibility=req.visibility)


@router.post("/decisions/{decision_id}/explain", response_model=ExplainResponse)
def explain_decision(
    decision_id: str,
    x_user: str | None = Header(default=None, alias="X-User"),
) -> ExplainResponse:
    if not x_user:
        raise HTTPException(
            status_code=401,
            detail={
                "error": {
                    "code": "unauthenticated",
                    "message": "Missing X-User header.",
                    "details": {},
                }
            },
        )
    from app.services.decisions import get_decision_detail

    detail = get_decision_detail(decision_id, x_user)
    return explain_impact_with_source(detail)
