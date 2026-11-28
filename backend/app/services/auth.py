"""Swappable employee directory for auth."""
from fastapi import Header

from app.schemas import Employee
from app.services.errors import ApiError

_directory = None   # callable: employee_id -> Employee | None


def set_directory(fn):
    global _directory
    _directory = fn


def get_employee(emp_id: str):
    return _directory(emp_id) if _directory else None


def require_user(x_user: str | None = Header(default=None, alias="X-User")) -> Employee:
    if not x_user:
        raise ApiError(401, "unauthenticated", "Missing X-User header")
    emp = get_employee(x_user)
    if emp is None:
        raise ApiError(401, "unauthenticated", f"Unknown user {x_user}")
    return emp
