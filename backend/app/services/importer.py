"""Workbook import service."""
from __future__ import annotations

import sqlite3
import tempfile
from pathlib import Path

import pandas as pd

from app import repo
from app.core.ingest import Org, validate_org
from app.db import reset_derived, tx
from app.services import orgcache
from app.services.errors import ApiError

DEFAULT_WORKBOOK = Path(__file__).resolve().parents[3] / "data" / "PS02_Ripple_Effect.xlsx"


def import_workbook(conn: sqlite3.Connection, file_bytes: bytes | None = None) -> dict:
    """Import workbook into SQLite. If validation fails, aborts before touching DB."""
    if file_bytes is not None:
        with tempfile.NamedTemporaryFile(suffix=".xlsx", delete=False) as tmp:
            tmp.write(file_bytes)
            tmp_path = Path(tmp.name)
        try:
            org = Org.load(tmp_path)
        except ValueError as e:
            msg = str(e)
            issue_lines = [line.strip() for line in msg.split("\n") if line.strip() and not line.startswith("Validation errors:")]
            issues = [{"code": "validation_error", "message": l, "severity": "blocking"} for l in issue_lines] or [
                {"code": "validation_error", "message": msg, "severity": "blocking"}
            ]
            raise ApiError(422, "import_blocked", "Workbook validation failed", {"issues": issues})
        finally:
            tmp_path.unlink(missing_ok=True)
    else:
        if not DEFAULT_WORKBOOK.exists():
            raise FileNotFoundError(f"Bundled workbook not found at {DEFAULT_WORKBOOK}")
        org = Org.load(DEFAULT_WORKBOOK)

    # Wipe derived tables and recreate schema if needed
    reset_derived(conn)

    # In one transaction: wipe base tables, insert org + decisions
    with tx(conn):
        conn.execute("DELETE FROM employees")
        conn.execute("DELETE FROM work_items")
        conn.execute("DELETE FROM dependencies")
        conn.execute("DELETE FROM decisions")

        repo.load_org_rows(conn, org)

        for d in org.decisions:
            reverses_id = None if pd.isna(d.reverses_id) or not d.reverses_id else str(d.reverses_id).strip()
            repo.insert_decision(
                conn=conn,
                decision_id=d.decision_id,
                timestamp=str(d.timestamp),
                program_id=d.program_id,
                root_work_id=d.root_work_id,
                decider_id=d.decider_id,
                decision_type=d.decision_type,
                status=d.status,
                visibility=d.visibility,
                decision_text=d.decision_text,
                reverses_id=reverses_id,
                processed=0,
                source="workbook",
                imported_status=d.status,
            )

    orgcache.invalidate()

    counts = {
        "employees": len(org.employees),
        "work_items": len(org.work_items),
        "dependencies": len(org.dependencies),
        "decisions": len(org.decisions),
        "rules": len(org.rules),
    }

    return {
        "ok": True,
        "counts": counts,
        "issues": [],
    }
