"""Reversal service stub — implemented in Prompt 6."""
from __future__ import annotations

import sqlite3
from typing import Any

from app.services.errors import ApiError


def apply_reversal(conn: sqlite3.Connection, decision: dict[str, Any], actor: str) -> None:
    raise ApiError(501, "not_implemented", "Reversals are implemented in Prompt 6")
