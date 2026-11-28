"""Public and authenticated org routes: health, employees, summary, dashboard, program graph."""
from __future__ import annotations

import sqlite3

from fastapi import APIRouter, Depends

from app import repo
from app.db import get_db
from app.schemas import DashboardCounts, Employee, OrgSummary, ProgramGraph
from app.services import admin, graph
from app.services.auth import require_user
from app.services.orgcache import workbook_employee_list

public_router = APIRouter(prefix="/api")
router = APIRouter(prefix="/api")


@public_router.get("/health")
def health():
    return {"ok": True}


@public_router.get("/employees", response_model=list[Employee])
def list_employees(db: sqlite3.Connection = Depends(get_db)):
    emps = repo.list_employees(db)
    if not emps:
        return workbook_employee_list()
    return emps


@router.get("/org/summary", response_model=OrgSummary)
def get_org_summary(
    db: sqlite3.Connection = Depends(get_db),
    viewer: Employee = Depends(require_user),
):
    return admin.org_summary(db)


@router.get("/dashboard", response_model=DashboardCounts)
def get_dashboard(
    db: sqlite3.Connection = Depends(get_db),
    viewer: Employee = Depends(require_user),
):
    return admin.dashboard(db)


@router.get("/programs/{program_id}/graph", response_model=ProgramGraph)
def get_program_graph(
    program_id: str,
    db: sqlite3.Connection = Depends(get_db),
    viewer: Employee = Depends(require_user),
):
    return graph.program_graph(db, program_id, viewer)
