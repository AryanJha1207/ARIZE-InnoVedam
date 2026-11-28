"""Admin service: replay, reset, dashboard counts, and org summary."""
from __future__ import annotations

import json
import logging
import sqlite3
import sys
from pathlib import Path
from typing import Any

from app import repo
from app.db import reset_derived, tx
from app.schemas import DashboardCounts, OrgSummary
from app.services import orgcache, pipeline, reversal
from app.services.errors import ApiError

logger = logging.getLogger(__name__)

SPLIT_PATH = Path(__file__).resolve().parents[3] / "data" / "split.json"


def split_ids(split: str) -> set[str] | None:
    """Return decision IDs belonging to the given split ('all', 'dev', 'holdout')."""
    if split == "all":
        return None

    if not SPLIT_PATH.exists():
        # Fallback to computing split if file doesn't exist
        from app.core.ingest import Org
        from app.split import make_split
        org = Org.load(Path(__file__).resolve().parents[3] / "data" / "PS02_Ripple_Effect.xlsx")
        data = make_split(org)
    else:
        data = json.loads(SPLIT_PATH.read_text())

    if split == "holdout":
        logger.warning("WARNING: holdout replay — run once at the end")
        return set(data.get("holdout", []))
    elif split == "dev":
        return set(data.get("dev", []))
    else:
        raise ApiError(400, "bad_request", f"Unknown split: {split}. Allowed: 'all', 'dev', 'holdout'")


def process_decision_system(conn: sqlite3.Connection, decision: dict[str, Any]) -> None:
    """Process a workbook decision during replay as actor 'system' without approver check."""
    decision_id = decision["decision_id"]

    # Audit decision_received if not already audited
    existing_audits = repo.list_audit(conn, decision_id=decision_id)
    if not any(a["event"] == "decision_received" for a in existing_audits):
        repo.append_audit(
            conn,
            decision_id,
            "decision_received",
            decision["decider_id"],
            {"status": decision["status"]},
        )

    if decision.get("decision_type") == "Reverse" and decision.get("reverses_id"):
        reversal.apply_reversal(conn, decision, actor=decision["decider_id"])
    else:
        pipeline.run_impact_pipeline(conn, decision, actor=decision["decider_id"])


def replay(conn: sqlite3.Connection, split: str = "all", actor: str = "system") -> dict[str, int]:
    """Replay workbook decisions of the split in (timestamp, decision_id) order.

    Idempotent on double run.
    """
    target_ids = split_ids(split)

    # Fetch all workbook decisions ordered by timestamp ASC, decision_id ASC
    cur = conn.execute(
        """SELECT * FROM decisions
           WHERE source = 'workbook'
           ORDER BY timestamp ASC, decision_id ASC"""
    )
    all_wb = [dict(row) for row in cur.fetchall()]

    if target_ids is not None:
        wb_decisions = [d for d in all_wb if d["decision_id"] in target_ids]
    else:
        wb_decisions = all_wb

    for d in wb_decisions:
        did = d["decision_id"]
        # Reload latest state from DB in case a previous reversal updated it
        cur_d = repo.get_decision(conn, did)
        if not cur_d:
            continue

        if cur_d["status"] == "Draft":
            existing_audits = repo.list_audit(conn, decision_id=did)
            if not any(a["event"] == "held_no_action" for a in existing_audits):
                with tx(conn):
                    repo.append_audit(
                        conn,
                        did,
                        "decision_received",
                        cur_d["decider_id"],
                        {"status": "Draft"},
                    )
                    repo.append_audit(
                        conn,
                        did,
                        "held_no_action",
                        cur_d["decider_id"],
                        {"reason": "draft"},
                    )

        elif cur_d["status"] in ("Approved", "Reversed") and not cur_d["processed"]:
            if cur_d.get("decision_type") == "Reverse" and cur_d.get("reverses_id"):
                target = repo.get_decision(conn, cur_d["reverses_id"])
                if not target or (target_ids is not None and target["decision_id"] not in target_ids):
                    raise ApiError(422, "validation_error", "reversal target not in split")

            try:
                with tx(conn):
                    process_decision_system(conn, cur_d)
            except Exception as e:
                if isinstance(e, ApiError):
                    raise
                raise ApiError(500, "internal_error", f"Replay failed on decision {did}: {e}", details={"decision_id": did})

    # Count processed and held_drafts among the split
    processed_count = 0
    held_count = 0
    for d in wb_decisions:
        cur_d = repo.get_decision(conn, d["decision_id"])
        if cur_d:
            if cur_d["processed"] == 1:
                processed_count += 1
            elif cur_d["status"] == "Draft":
                held_count += 1

    return {"processed": processed_count, "held_drafts": held_count}


def reset(conn: sqlite3.Connection) -> dict[str, bool]:
    """Remove UI-created decisions and derived state; restore workbook decisions."""
    # Derived state wipe (outside tx because executescript resets sqlite_sequence)
    reset_derived(conn)

    with tx(conn):
        conn.execute("DELETE FROM decisions WHERE source = 'ui'")
        conn.execute("UPDATE decisions SET status = imported_status, processed = 0 WHERE source = 'workbook'")

    orgcache.invalidate()
    return {"ok": True}


def dashboard(conn: sqlite3.Connection) -> DashboardCounts:
    """Compute aggregate counts matching contracts/fixtures/dashboard.json."""
    # Decisions
    cur = conn.execute("SELECT status, count(*) as c FROM decisions GROUP BY status")
    dec_counts = {row["status"]: row["c"] for row in cur.fetchall()}
    total_decisions = sum(dec_counts.values())
    approved_decisions = dec_counts.get("Approved", 0) + dec_counts.get("Reversed", 0)
    draft_decisions = dec_counts.get("Draft", 0)

    # Actions / Notifications
    cur = conn.execute("SELECT status, count(*) as c FROM notifications GROUP BY status")
    notif_counts = {row["status"]: row["c"] for row in cur.fetchall()}

    pending = notif_counts.get("Pending", 0)
    acknowledged = notif_counts.get("Acknowledged", 0)
    in_progress = notif_counts.get("InProgress", 0)
    completed = notif_counts.get("Completed", 0)
    withdrawn = notif_counts.get("Withdrawn", 0)

    # Open reviews
    cur = conn.execute("SELECT count(*) as c FROM review_queue WHERE state = 'Open'")
    review_required = cur.fetchone()["c"]

    return DashboardCounts(
        decisions_total=total_decisions,
        decisions_approved=approved_decisions,
        decisions_draft=draft_decisions,
        actions_pending=pending,
        actions_acknowledged=acknowledged,
        actions_in_progress=in_progress,
        actions_completed=completed,
        actions_withdrawn=withdrawn,
        review_required=review_required,
    )


def org_summary(conn: sqlite3.Connection) -> OrgSummary:
    """Compute organization summary matching contracts/fixtures/org_summary.json."""
    total_employees = conn.execute("SELECT count(*) as c FROM employees").fetchone()["c"]
    total_work_items = conn.execute("SELECT count(*) as c FROM work_items").fetchone()["c"]
    total_dependencies = conn.execute("SELECT count(*) as c FROM dependencies").fetchone()["c"]
    total_decisions = conn.execute("SELECT count(*) as c FROM decisions").fetchone()["c"]

    cur_teams = conn.execute("SELECT DISTINCT team FROM employees WHERE team IS NOT NULL AND team != '' ORDER BY team ASC")
    teams = [r["team"] for r in cur_teams.fetchall()]

    cur_progs = conn.execute("SELECT DISTINCT program_id FROM work_items WHERE program_id IS NOT NULL AND program_id != '' ORDER BY program_id ASC")
    programs = [r["program_id"] for r in cur_progs.fetchall()]

    return OrgSummary(
        total_employees=total_employees,
        total_work_items=total_work_items,
        total_dependencies=total_dependencies,
        total_decisions=total_decisions,
        teams=teams,
        programs=programs,
    )
