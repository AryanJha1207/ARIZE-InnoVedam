"""Review queue service: open, resolve, list, and build detail review items."""
from __future__ import annotations

import sqlite3
from typing import Any

from app import repo
from app.services import orgcache, visibility
from app.services.errors import ApiError


def open_review(
    conn: sqlite3.Connection,
    decision_id: str,
    notification_id: str,
    reason: str,
) -> dict[str, Any]:
    """Write a new review_queue row; return the created row dict."""
    review_id = repo.next_id(conn, "review", "R{:04d}")
    repo.insert_review(
        conn,
        review_id=review_id,
        decision_id=decision_id,
        notification_id=notification_id,
        reason=reason,
        state="Open",
    )
    return {
        "review_id": review_id,
        "decision_id": decision_id,
        "notification_id": notification_id,
        "reason": reason,
        "state": "Open",
    }


def resolve_review(conn: sqlite3.Connection, review_id: str) -> None:
    """Mark a single review item as Resolved by its id."""
    conn.execute(
        """UPDATE review_queue
           SET state = 'Resolved', resolved_at = ?
           WHERE review_id = ? AND state = 'Open'""",
        (repo.now_iso(), review_id),
    )


def list_reviews(
    conn: sqlite3.Connection,
    decision_id: str | None = None,
    state: str | None = None,
) -> list[dict[str, Any]]:
    """List review_queue rows, optionally filtered by decision_id and/or state."""
    query = "SELECT * FROM review_queue WHERE 1=1"
    params: list[Any] = []
    if decision_id:
        query += " AND decision_id = ?"
        params.append(decision_id)
    if state:
        query += " AND state = ?"
        params.append(state)
    query += " ORDER BY created_at ASC"
    cur = conn.execute(query, params)
    return [dict(row) for row in cur.fetchall()]


def build_review_items(
    conn: sqlite3.Connection,
    decision_id: str,
    viewer: Any,
    org: Any,
    decision_row: dict[str, Any],
) -> list[dict[str, Any]]:
    """Build review_items list for DecisionDetail.

    Only visible to the decider or decider's manager, and only if the viewer
    has clearance to view the decision.  Everyone else sees [].
    """
    decider_id = decision_row.get("decider_id")
    dec_vis = decision_row.get("visibility", "Internal")

    # Only decider or manager can see review items
    is_decider = viewer.employee_id == decider_id
    is_manager = False
    if org and decider_id:
        decider_emp = org.employees_by_id.get(decider_id)
        if decider_emp and decider_emp.manager_id == viewer.employee_id:
            is_manager = True

    if not (is_decider or is_manager):
        return []

    # Must also have clearance
    if not visibility.viewer_can_view_decision(decision_row, viewer, org):
        return []

    rows = list_reviews(conn, decision_id=decision_id)
    items = []
    for r in rows:
        items.append({
            "review_id": r["review_id"],
            "decision_id": r["decision_id"],
            "notification_id": r.get("notification_id"),
            "reason": r.get("reason", ""),
            "state": r.get("state", "Open"),
        })
    return items
