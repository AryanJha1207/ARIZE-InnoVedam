"""Public and authenticated org routes."""
from __future__ import annotations

import sqlite3

from fastapi import APIRouter, Depends

from app import repo
from app.db import get_db
from app.schemas import Employee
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
