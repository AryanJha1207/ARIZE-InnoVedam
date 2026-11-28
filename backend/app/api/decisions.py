"""Decisions router: creation, listing, detail."""
from __future__ import annotations

import sqlite3

from fastapi import APIRouter, Depends, Query, Response

from app.db import get_db
from app.schemas import CreateDecisionRequest, DecisionDetail, DecisionSummary, Employee
from app.services import decisions
from app.services.auth import require_user

router = APIRouter(prefix="/api/decisions")


@router.post("", status_code=201, response_model=DecisionDetail)
def create_decision(
    req: CreateDecisionRequest,
    db: sqlite3.Connection = Depends(get_db),
    viewer: Employee = Depends(require_user),
):
    return decisions.create_decision(db, viewer, req)


@router.get("", response_model=list[DecisionSummary])
def list_decisions(
    status: str | None = Query(default=None),
    program_id: str | None = Query(default=None),
    db: sqlite3.Connection = Depends(get_db),
    viewer: Employee = Depends(require_user),
):
    return decisions.list_decisions(db, viewer, status=status, program_id=program_id)


@router.get("/{decision_id}", response_model=DecisionDetail)
def get_decision(
    decision_id: str,
    db: sqlite3.Connection = Depends(get_db),
    viewer: Employee = Depends(require_user),
):
    return decisions.get_decision_detail_conn(db, decision_id, viewer)
