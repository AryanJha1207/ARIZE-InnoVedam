"""Authentication routes: login, current user, logout."""
from __future__ import annotations

import sqlite3

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app import repo
from app.db import get_db
from app.schemas import Employee
from app.services.auth import get_employee, issue_token, require_user, verify_password
from app.services.errors import ApiError
from app.services.orgcache import workbook_employee_list

public_router = APIRouter(prefix="/api/auth")
router = APIRouter(prefix="/api/auth")


class LoginRequest(BaseModel):
    identifier: str
    password: str
    remember: bool = False


class LoginResponse(BaseModel):
    token: str
    user: Employee
    expires_in: int


def _resolve_employee(db: sqlite3.Connection, identifier: str) -> Employee | None:
    cleaned = identifier.strip()
    if "@" in cleaned:
        cleaned = cleaned.split("@", 1)[0]
    cleaned_upper = cleaned.upper()

    emp = get_employee(cleaned_upper)
    if emp is not None:
        return emp

    emps = repo.list_employees(db) or workbook_employee_list()
    for candidate in emps:
        if candidate.employee_id.upper() == cleaned_upper:
            return candidate
    return None


@public_router.post("/login", response_model=LoginResponse)
def login(req: LoginRequest, db: sqlite3.Connection = Depends(get_db)):
    if not req.identifier.strip() or not req.password:
        raise ApiError(422, "validation_error", "Employee ID and password are required")

    emp = _resolve_employee(db, req.identifier)
    if emp is None or not verify_password(emp, req.password):
        raise ApiError(401, "unauthenticated", "Invalid Employee ID or password")

    ttl = 86400 * 7 if req.remember else 86400
    token = issue_token(emp.employee_id, ttl_seconds=ttl)
    return LoginResponse(token=token, user=emp, expires_in=ttl)


@public_router.post("/logout")
def logout():
    return {"ok": True}


@router.get("/me", response_model=Employee)
def me(viewer: Employee = Depends(require_user)):
    return viewer
