"""Revision service stub — returns 501 until B1 provides plan_revision."""
from __future__ import annotations

import sqlite3
from typing import Any

from app.schemas import DecisionDetail, Employee
from app.services.errors import ApiError


def revise_decision(
    conn: sqlite3.Connection,
    decision_id: str,
    viewer: Employee,
    req: Any,
) -> DecisionDetail:
    """Revise a decision. Currently returns 501 because B1's plan_revision is not available."""
    raise ApiError(
        501,
        "not_implemented",
        "Revision not yet implemented: B1's plan_revision function is missing from core/",
    )
