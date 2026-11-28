"""Decision lifecycle management: approval, processing, preview, reversal."""
from __future__ import annotations

import sqlite3
from typing import Any

from app import repo
from app.db import tx
from app.schemas import DecisionDetail, Employee
from app.services import decisions, orgcache, pipeline, reversal, visibility
from app.services.errors import ApiError


def approve_decision(conn: sqlite3.Connection, decision_id: str, viewer: Employee) -> DecisionDetail:
    """Approve a decision (only decider or decider manager) and trigger impact pipeline."""
    with tx(conn):
        d = repo.get_decision(conn, decision_id)
        if d is None:
            raise ApiError(404, "not_found", f"Decision {decision_id} not found")

        org = orgcache.get_org(conn)
        decider_emp = org.employees_by_id.get(d["decider_id"])
        is_decider = viewer.employee_id == d["decider_id"]
        is_manager = decider_emp is not None and decider_emp.manager_id == viewer.employee_id

        if not (is_decider or is_manager):
            raise ApiError(403, "forbidden", "Only decider or decider manager can approve")

        # Idempotent return if already Approved and processed
        if d["status"] == "Approved" and d["processed"]:
            pass
        else:
            if d["status"] != "Draft" and not (d["status"] == "Approved" and not d["processed"]):
                raise ApiError(409, "conflict", f"Decision is not a Draft (current: {d['status']})")

            if d["status"] == "Draft":
                repo.update_decision(conn, decision_id, status="Approved")
                # Keep the in-flight decision snapshot in sync with the DB row;
                # the B1 pipeline gates on this value before discovering impact.
                d["status"] = "Approved"
                repo.append_audit(
                    conn,
                    decision_id,
                    "approved",
                    viewer.employee_id,
                    {"status": "Approved"},
                )

            if d.get("decision_type") == "Reverse" and d.get("reverses_id"):
                reversal.apply_reversal(conn, d, viewer.employee_id)
            else:
                pipeline.run_impact_pipeline(conn, d, viewer.employee_id)

    return decisions.get_decision_detail_conn(conn, decision_id, viewer)


def process_decision(conn: sqlite3.Connection, decision_id: str, viewer: Employee) -> DecisionDetail:
    """Process an Approved but unprocessed decision."""
    with tx(conn):
        d = repo.get_decision(conn, decision_id)
        if d is None:
            raise ApiError(404, "not_found", f"Decision {decision_id} not found")

        if d["status"] == "Draft":
            raise ApiError(409, "conflict", "Cannot process a Draft decision directly; approve it first")

        if d["status"] == "Approved" and d["processed"]:
            pass
        elif d["status"] == "Approved" and not d["processed"]:
            if d.get("decision_type") == "Reverse" and d.get("reverses_id"):
                reversal.apply_reversal(conn, d, viewer.employee_id)
            else:
                pipeline.run_impact_pipeline(conn, d, viewer.employee_id)

    return decisions.get_decision_detail_conn(conn, decision_id, viewer)


def reverse_decision(
    conn: sqlite3.Connection,
    target_id: str,
    viewer: Employee,
    text: str | None = None,
) -> DecisionDetail:
    """Reverse an approved decision and return the reversal decision's detail."""
    with tx(conn):
        target = repo.get_decision(conn, target_id)
        if target is None:
            raise ApiError(404, "not_found", f"Decision {target_id} not found")

        org = orgcache.get_org(conn)
        decider_emp = org.employees_by_id.get(target["decider_id"])
        is_decider = viewer.employee_id == target["decider_id"]
        is_manager = decider_emp is not None and decider_emp.manager_id == viewer.employee_id

        if not (is_decider or is_manager):
            raise ApiError(403, "forbidden", "Only decider or decider manager can reverse a decision")

        if target["status"] == "Reversed":
            # Idempotent: return existing reversal decision detail
            existing_rev = conn.execute(
                "SELECT decision_id FROM decisions WHERE reverses_id = ? ORDER BY timestamp DESC LIMIT 1",
                (target_id,),
            ).fetchone()
            if existing_rev:
                return decisions.get_decision_detail_conn(conn, existing_rev["decision_id"], viewer)

        if target["status"] != "Approved" or not target["processed"]:
            raise ApiError(409, "conflict", f"Target is not an Approved, processed decision (status: {target['status']})")

        # Create new reversal decision
        rev_id = repo.next_id(conn, "decision", "D{:03d}")
        decision_text = text or f"Reverse: reversal of {target_id}"

        reversal_data = {
            "decision_id": rev_id,
            "timestamp": repo.now_iso(),
            "program_id": target["program_id"],
            "root_work_id": target["root_work_id"],
            "decider_id": viewer.employee_id,
            "decision_type": "Reverse",
            "status": "Approved",
            "visibility": target["visibility"],
            "reverses_id": target_id,
            "decision_text": decision_text,
            "processed": 0,
            "source": "ui",
        }

        repo.insert_decision(
            conn,
            decision_id=rev_id,
            timestamp=reversal_data["timestamp"],
            program_id=reversal_data["program_id"],
            root_work_id=reversal_data["root_work_id"],
            decider_id=reversal_data["decider_id"],
            decision_type=reversal_data["decision_type"],
            status=reversal_data["status"],
            visibility=reversal_data["visibility"],
            decision_text=reversal_data["decision_text"],
            reverses_id=reversal_data["reverses_id"],
            processed=0,
            source="ui",
        )
        repo.append_audit(
            conn,
            rev_id,
            "decision_received",
            viewer.employee_id,
            {"status": "Approved"},
        )
        repo.append_audit(
            conn,
            rev_id,
            "approved",
            viewer.employee_id,
            {"status": "Approved"},
        )

        reversal.apply_reversal(conn, reversal_data, viewer.employee_id)

    return decisions.get_decision_detail_conn(conn, rev_id, viewer)


def preview_decision(conn: sqlite3.Connection, decision_id: str, viewer: Employee) -> DecisionDetail:
    """Read-only preview of decision impact without persisting anything or writing audit logs."""
    d = repo.get_decision(conn, decision_id)
    if d is None:
        raise ApiError(404, "not_found", f"Decision {decision_id} not found")

    org = orgcache.get_org(conn)
    if d["processed"]:
        impact_items = repo.load_impact(conn, decision_id)
        excluded = repo.load_excluded(conn, decision_id)
    else:
        impact_items, excluded = pipeline.discover_impact(org, d["root_work_id"])

    recipients = pipeline.select_recipients(org, impact_items)
    insights = decisions.compute_decision_insights(d, org, impact_items)

    detail = DecisionDetail(
        decision_id=d["decision_id"],
        timestamp=d["timestamp"],
        program_id=d["program_id"],
        root_work_id=d["root_work_id"],
        decider_id=d["decider_id"],
        decision_type=d["decision_type"],
        status=d["status"],
        visibility=d["visibility"],
        reverses_id=d.get("reverses_id"),
        decision_text=d["decision_text"],
        impacts=impact_items,
        notifications=[],
        audit_events=[],
        note="Preview only: nothing was sent.",
        recipients=list(recipients.keys()),
        reverses=d.get("reverses_id"),
        excluded=excluded,
        review_items=[],
        insights=insights,
    )

    return visibility.restrict_detail(detail, viewer, org)
