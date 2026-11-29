"""Swappable employee directory and session token auth."""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import time

from fastapi import Header

from app.schemas import Employee
from app.services.errors import ApiError

_directory = None   # callable: employee_id -> Employee | None
_TOKEN_SECRET = os.getenv("RIPPLE_AUTH_SECRET", "ripple-dev-secret-change-in-prod").encode("utf-8")


def set_directory(fn):
    global _directory
    _directory = fn


def get_employee(emp_id: str):
    return _directory(emp_id) if _directory else None


def _b64_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64_decode(text: str) -> bytes:
    pad = "=" * (-len(text) % 4)
    return base64.urlsafe_b64decode(text + pad)


def issue_token(emp_id: str, ttl_seconds: int = 86400 * 7) -> str:
    payload = json.dumps({"sub": emp_id, "exp": int(time.time()) + ttl_seconds}, separators=(",", ":")).encode("utf-8")
    body = _b64_encode(payload)
    sig = hmac.new(_TOKEN_SECRET, body.encode("ascii"), hashlib.sha256).digest()
    return f"{body}.{_b64_encode(sig)}"


def verify_token(token: str) -> str | None:
    try:
        body, sig_b64 = token.split(".", 1)
        expected = hmac.new(_TOKEN_SECRET, body.encode("ascii"), hashlib.sha256).digest()
        if not hmac.compare_digest(_b64_encode(expected), sig_b64):
            return None
        payload = json.loads(_b64_decode(body).decode("utf-8"))
        if int(payload.get("exp", 0)) < int(time.time()):
            return None
        sub = payload.get("sub")
        return str(sub) if sub else None
    except Exception:
        return None


def verify_password(emp: Employee, password: str) -> bool:
    configured = os.getenv("RIPPLE_AUTH_PASSWORD")
    if configured:
        return hmac.compare_digest(password, configured)
    normalized = password.strip()
    eid_lower = emp.employee_id.lower()
    return normalized in {"ripple", "ripple123", eid_lower, f"{eid_lower}@ripple"}


def require_user(
    authorization: str | None = Header(default=None, alias="Authorization"),
    x_user: str | None = Header(default=None, alias="X-User"),
) -> Employee:
    emp_id: str | None = None

    if authorization and authorization.lower().startswith("bearer "):
        token = authorization[7:].strip()
        emp_id = verify_token(token)
        if not emp_id:
            raise ApiError(401, "unauthenticated", "Invalid or expired session token")

    if not emp_id and x_user:
        emp_id = x_user

    if not emp_id:
        raise ApiError(401, "unauthenticated", "Missing authentication credentials")

    emp = get_employee(emp_id)
    if emp is None:
        raise ApiError(401, "unauthenticated", f"Unknown user {emp_id}")
    return emp
