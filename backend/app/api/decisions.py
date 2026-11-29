"""Decisions router: creation, listing, detail, lifecycle (approve, process, preview, reverse)."""
from __future__ import annotations

import sqlite3
from typing import Optional

from fastapi import APIRouter, Body, Depends, Query
from pydantic import BaseModel

from app.db import get_db
from app.schemas import CreateDecisionRequest, DecisionDetail, DecisionSummary, Employee
from app.services import decisions, lifecycle, revision
from app.services.auth import require_user

router = APIRouter(prefix="/api/decisions")


class ReverseBody(BaseModel):
    text: Optional[str] = None


class ReviseBody(BaseModel):
    text: Optional[str] = None
    root_work_id: Optional[str] = None
    program_id: Optional[str] = None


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


# Parameterized routes placed after static ones
@router.get("/{decision_id}/preview", response_model=DecisionDetail)
def preview_decision(
    decision_id: str,
    db: sqlite3.Connection = Depends(get_db),
    viewer: Employee = Depends(require_user),
):
    return lifecycle.preview_decision(db, decision_id, viewer)


@router.post("/{decision_id}/approve", response_model=DecisionDetail)
def approve_decision(
    decision_id: str,
    db: sqlite3.Connection = Depends(get_db),
    viewer: Employee = Depends(require_user),
):
    return lifecycle.approve_decision(db, decision_id, viewer)


@router.post("/{decision_id}/process", response_model=DecisionDetail)
def process_decision(
    decision_id: str,
    db: sqlite3.Connection = Depends(get_db),
    viewer: Employee = Depends(require_user),
):
    return lifecycle.process_decision(db, decision_id, viewer)


@router.post("/{decision_id}/reverse", response_model=DecisionDetail)
def reverse_decision(
    decision_id: str,
    body: Optional[ReverseBody] = Body(default=None),
    db: sqlite3.Connection = Depends(get_db),
    viewer: Employee = Depends(require_user),
):
    text = body.text if body else None
    return lifecycle.reverse_decision(db, decision_id, viewer, text=text)


@router.post("/{decision_id}/revise", response_model=DecisionDetail)
def revise_decision(
    decision_id: str,
    body: Optional[ReviseBody] = Body(default=None),
    db: sqlite3.Connection = Depends(get_db),
    viewer: Employee = Depends(require_user),
):
    return revision.revise_decision(db, decision_id, viewer, body)


@router.get("/{decision_id}/acknowledgements")
def get_decision_acknowledgements(
    decision_id: str,
    as_of: str | None = Query(default=None),
    db: sqlite3.Connection = Depends(get_db),
    viewer: Employee = Depends(require_user),
):
    return decisions.get_pending_acknowledgements(db, decision_id, viewer, as_of=as_of)


@router.get("/{decision_id}", response_model=DecisionDetail)
def get_decision(
    decision_id: str,
    db: sqlite3.Connection = Depends(get_db),
    viewer: Employee = Depends(require_user),
):
    return decisions.get_decision_detail_conn(db, decision_id, viewer)


@router.delete("/{decision_id}")
def delete_decision(
    decision_id: str,
    db: sqlite3.Connection = Depends(get_db),
    viewer: Employee = Depends(require_user),
):
    return decisions.delete_decision(db, decision_id, viewer)
