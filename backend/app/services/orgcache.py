"""Shared cached access to Org structures from DB and workbook."""
from __future__ import annotations

import functools
import sqlite3
from pathlib import Path
from typing import Any

from app import repo
from app.core.ingest import Org
from app.db import db_path
from app.schemas import Decision, Employee, Rule

_WORKBOOK_PATH = Path(__file__).resolve().parents[3] / "data" / "PS02_Ripple_Effect.xlsx"
_cached_orgs: dict[tuple[str, int], Org] = {}
_import_counter: int = 0


def invalidate() -> None:
    """Invalidate cached Org when an import or reset occurs."""
    global _import_counter
    _import_counter += 1
    _cached_orgs.clear()


def get_org(conn: sqlite3.Connection) -> Org:
    """Return an Org instance built from the database, cached by db path and import counter."""
    global _import_counter
    key = (db_path(), _import_counter)
    if key in _cached_orgs:
        return _cached_orgs[key]

    employees = repo.list_employees(conn)
    work_items = repo.list_work_items(conn)
    dependencies = repo.list_dependencies(conn)
    decisions_rows = repo.list_decisions(conn)

    decisions = [
        Decision(
            decision_id=row["decision_id"],
            timestamp=row["timestamp"],
            program_id=row["program_id"],
            root_work_id=row["root_work_id"],
            decider_id=row["decider_id"],
            decision_type=row["decision_type"],
            status="Approved" if row["status"] == "Reversed" else row["status"],
            visibility=row["visibility"],
            reverses_id=row["reverses_id"],
            decision_text=row["decision_text"],
        )
        for row in decisions_rows
    ]

    # Rules can be loaded from workbook if present
    rules: list[Rule] = []
    if _WORKBOOK_PATH.exists():
        try:
            wb_org = _load_workbook_org()
            rules = wb_org.rules
        except Exception:
            pass

    org = Org(
        employees=employees,
        work_items=work_items,
        dependencies=dependencies,
        decisions=decisions,
        rules=rules,
    )
    org._build_indices()
    _cached_orgs[key] = org
    return org


@functools.lru_cache(maxsize=1)
def _load_workbook_org() -> Org:
    return Org.load(_WORKBOOK_PATH)


def workbook_employees() -> dict[str, Employee]:
    """Fallback workbook employee lookup."""
    org = _load_workbook_org()
    return org.employees_by_id


def workbook_employee_list() -> list[Employee]:
    """Fallback workbook employee list."""
    org = _load_workbook_org()
    return org.employees
