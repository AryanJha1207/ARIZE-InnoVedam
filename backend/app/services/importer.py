"""Workbook import service; workbook parsing and validation are owned by B1."""
from __future__ import annotations

import sqlite3
from pathlib import Path
from types import SimpleNamespace

from app import repo
from app.core import Org as CoreOrg, issue_to_api, validate_org
from app.db import reset_derived, tx
from app.schemas import Dependency, Employee, WorkItem
from app.services import orgcache
from app.services.errors import ApiError

DEFAULT_WORKBOOK = Path(__file__).resolve().parents[3] / "data" / "PS02_Ripple_Effect.xlsx"


def _to_repository_org(org: CoreOrg) -> SimpleNamespace:
    """Adapt B1's canonical row maps into B2 repository input models."""
    employees = [Employee(**row) for _, row in sorted(org.employees.items())]
    work_items = [WorkItem(**row) for _, row in sorted(org.work.items())]
    dependencies = [
        Dependency(**row)
        for row in org.dependency_rows
    ]
    return SimpleNamespace(employees=employees, work_items=work_items, dependencies=dependencies)


def import_workbook(conn: sqlite3.Connection, file_bytes: bytes | None = None) -> dict:
    """Load and validate via B1, then atomically replace persisted organization data."""
    source = file_bytes if file_bytes is not None else DEFAULT_WORKBOOK
    if file_bytes is None and not DEFAULT_WORKBOOK.exists():
        raise FileNotFoundError(f"Bundled workbook not found at {DEFAULT_WORKBOOK}")

    try:
        org = CoreOrg.load(source)
        issues = validate_org(org)
    except (TypeError, ValueError) as exc:
        raise ApiError(
            422,
            "validation_error",
            "Workbook validation failed",
            {"issues": [{"code": "validation_error", "message": str(exc), "severity": "blocking", "details": {}}]},
        ) from exc

    api_issues = [issue_to_api(issue) for issue in issues]
    blocking = [issue for issue in api_issues if issue["severity"] == "blocking"]
    if blocking:
        raise ApiError(422, "validation_error", "Workbook validation failed", {"issues": blocking})

    repository_org = _to_repository_org(org)
    with tx(conn):
        reset_derived(conn)
        # Delete referencing rows before their parent rows. The order remains safe
        # if foreign-key constraints are enabled in a later schema migration.
        conn.execute("DELETE FROM decisions")
        conn.execute("DELETE FROM dependencies")
        conn.execute("DELETE FROM work_items")
        conn.execute("DELETE FROM employees")
        repo.load_org_rows(conn, repository_org)

        for decision in org.decisions:
            repo.insert_decision(
                conn=conn,
                decision_id=decision["decision_id"],
                timestamp=str(decision["timestamp"]),
                program_id=decision["program_id"],
                root_work_id=decision["root_work_id"],
                decider_id=decision["decider_id"],
                decision_type=decision["decision_type"],
                status=decision["status"],
                visibility=decision["visibility"],
                decision_text=decision["decision_text"],
                reverses_id=decision.get("reverses_id"),
                processed=0,
                source="workbook",
                imported_status=decision["status"],
            )
        repo.assert_referential_integrity(conn)

    orgcache.invalidate()
    return {
        "ok": True,
        "counts": {
            "employees": len(org.employees),
            "work_items": len(org.work),
            "dependencies": len(org.dependency_rows),
            "decisions": len(org.decisions),
            "rules": len(org.rules),
        },
        "issues": [issue for issue in api_issues if issue["severity"] != "blocking"],
    }
