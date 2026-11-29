"""Action management: transitions, resolve, and notification queries."""
from __future__ import annotations

import json
import sqlite3
from typing import Any

from app import repo
from app.core import ACTION_TRANSITIONS, can_transition as b1_can_transition
from app.core.coordination import escalation_targets, loop_closure
from app.db import tx
from app.schemas import Employee, Notification
from app.services import orgcache, visibility
from app.services.errors import ApiError

def can_transition(current: str, target: str) -> bool:
    """Delegate lifecycle transition validity to B1's authoritative rule."""
    return b1_can_transition(current, target)


def transition(
    conn: sqlite3.Connection,
    notification_id: str,
    viewer: Employee,
    to_status: str,
    note: str | None = None,
) -> Notification:
    """Transition notification status. Only recipient can transition."""
    with tx(conn):
        notif_row = repo.get_notification(conn, notification_id)
        if notif_row is None:
            raise ApiError(404, "not_found", f"Notification {notification_id} not found")

        recipient_id = notif_row["recipient_id"]
        if viewer.employee_id != recipient_id:
            raise ApiError(
                403,
                "forbidden",
                "Actor cannot transition a notification owned by another user",
                details={"recipient_id": recipient_id, "actor_id": viewer.employee_id},
            )

        current_status = notif_row["status"]
        allowed = sorted(list(ACTION_TRANSITIONS.get(current_status, set())))

        if not can_transition(current_status, to_status):
            raise ApiError(
                409,
                "conflict",
                f"Invalid state transition from {current_status} to {to_status}",
                details={
                    "current_status": current_status,
                    "requested_status": to_status,
                    "allowed": allowed,
                },
            )

        # Update notification history
        history = list(notif_row.get("history", []))
        history.append(f"Status changed from {current_status} to {to_status}")

        repo.update_notification(
            conn,
            notification_id,
            status=to_status,
            history_json=json.dumps(history),
        )

        # Insert action log
        repo.insert_action_log(
            conn,
            notification_id=notification_id,
            from_status=current_status,
            to_status=to_status,
            actor=viewer.employee_id,
            note=note or "",
        )

        # Audit event
        event_name = "acknowledged" if to_status == "Acknowledged" else "status_changed"
        repo.append_audit(
            conn,
            notif_row["decision_id"],
            event_name,
            viewer.employee_id,
            {
                "notification": notification_id,
                "from": current_status,
                "to": to_status,
                "note": note or "",
            },
        )

        # If to_status == 'Blocked' -> open review item + flag escalation targets
        if to_status == "Blocked":
            rev_id = repo.next_id(conn, "review", "R{:04d}")
            reason = f"Blocked: {note}" if note else f"Blocked by {viewer.employee_id}"
            repo.insert_review(
                conn,
                review_id=rev_id,
                decision_id=notif_row["decision_id"],
                notification_id=notification_id,
                reason=reason,
                state="Open",
            )
            org_for_esc = orgcache.get_org(conn)
            impact_items = repo.load_impact(conn, notif_row["decision_id"])
            edges = [
                (d.prerequisite_work_id, d.dependent_work_id)
                for d in org_for_esc.dependencies
            ]
            esc = escalation_targets(
                viewer.employee_id,
                notif_row["work_ids"],
                impact_items,
                edges,
                org_for_esc.employees_by_id,
            )
            repo.append_audit(
                conn,
                notif_row["decision_id"],
                "escalation_flagged",
                viewer.employee_id,
                {
                    "notification": notification_id,
                    "manager_id": esc["manager_id"],
                    "downstream_recipients": esc["downstream_recipients"],
                    "downstream_work_ids": esc["downstream_work_ids"],
                },
            )
        # If unblocking (Blocked -> InProgress) -> resolve open review items
        elif current_status == "Blocked" and to_status == "InProgress":
            conn.execute(
                """UPDATE review_queue
                   SET state = 'Resolved', resolved_at = ?
                   WHERE notification_id = ? AND state = 'Open'""",
                (repo.now_iso(), notification_id),
            )

        # Reversal loop closure: correction acted upon -> close ReviewRequired original
        if notif_row.get("kind") == "correction" and notif_row.get("supersedes_id"):
            orig_id = notif_row["supersedes_id"]
            orig_row = repo.get_notification(conn, orig_id)
            if orig_row is not None:
                closed_status = loop_closure(orig_row["status"], to_status)
                if closed_status is not None:
                    orig_hist = list(orig_row.get("history", []))
                    orig_hist.append(f"Status changed from {orig_row['status']} to {closed_status}")
                    repo.update_notification(
                        conn,
                        orig_id,
                        status=closed_status,
                        history_json=json.dumps(orig_hist),
                    )
                    repo.insert_action_log(
                        conn,
                        notification_id=orig_id,
                        from_status=orig_row["status"],
                        to_status=closed_status,
                        actor="system",
                        note=f"Loop closed by correction {notification_id}",
                    )
                    repo.append_audit(
                        conn,
                        orig_row["decision_id"],
                        "action_reconciled",
                        "system",
                        {
                            "notification": orig_id,
                            "correction_notification": notification_id,
                            "from": orig_row["status"],
                            "to": closed_status,
                            "loop_closed": True,
                        },
                    )

    updated = repo.get_notification(conn, notification_id)
    model = Notification(
        notification_id=updated["notification_id"],
        idempotency_key=updated["idempotency_key"],
        decision_id=updated["decision_id"],
        recipient_id=updated["recipient_id"],
        kind=updated["kind"],
        work_ids=updated["work_ids"],
        redacted=bool(updated.get("content", {}).get("redacted", False)),
        content=updated["content"],
        status=updated["status"],
        supersedes_id=updated.get("supersedes_id"),
        created_at=updated.get("created_at"),
        updated_at=updated.get("updated_at"),
        viewed_at=updated.get("viewed_at"),
        viewed_by=updated.get("viewed_by"),
    )
    org = orgcache.get_org(conn)
    decision = repo.get_decision(conn, model.decision_id)
    return visibility.restrict_notification(model, viewer, org, visibility.effective_visibility_for_viewer(decision, viewer, org)) if decision else model


def resolve(
    conn: sqlite3.Connection,
    notification_id: str,
    viewer: Employee,
    action: str,
    note: str | None = None,
) -> Notification:
    """Resolve a ReviewRequired notification. Only decider/manager of the decision can resolve."""
    with tx(conn):
        notif_row = repo.get_notification(conn, notification_id)
        if notif_row is None:
            raise ApiError(404, "not_found", f"Notification {notification_id} not found")

        current_status = notif_row["status"]
        if current_status != "ReviewRequired":
            raise ApiError(
                409,
                "conflict",
                f"Notification {notification_id} is not ReviewRequired (current: {current_status})",
            )

        # Find decider: for a notification on B010, the decider is B010's decider;
        # if on original decision B008, B008's decider.
        dec = repo.get_decision(conn, notif_row["decision_id"])
        if not dec:
            raise ApiError(404, "not_found", f"Decision {notif_row['decision_id']} not found")

        org = orgcache.get_org(conn)
        decider_emp = org.employees_by_id.get(dec["decider_id"])
        is_decider = viewer.employee_id == dec["decider_id"]
        is_manager = decider_emp is not None and decider_emp.manager_id == viewer.employee_id

        if not (is_decider or is_manager):
            raise ApiError(403, "forbidden", "Only the decider or decider manager can resolve review items")
        if not visibility.viewer_can_view_decision(dec, viewer, org):
            raise ApiError(403, "forbidden", "Viewer lacks clearance to resolve this decision's review items")

        if action == "withdraw":
            to_status = "Withdrawn"
        elif action == "compensated":
            to_status = "Completed"
        else:
            raise ApiError(400, "bad_request", f"Invalid resolve action {action}. Must be 'withdraw' or 'compensated'.")

        history = list(notif_row.get("history", []))
        history.append(f"Status resolved from ReviewRequired to {to_status}")

        repo.update_notification(
            conn,
            notification_id,
            status=to_status,
            history_json=json.dumps(history),
        )

        repo.insert_action_log(
            conn,
            notification_id=notification_id,
            from_status=current_status,
            to_status=to_status,
            actor=viewer.employee_id,
            note=note or f"Resolved via {action}",
        )

        repo.append_audit(
            conn,
            notif_row["decision_id"],
            "resolved",
            viewer.employee_id,
            {
                "notification": notification_id,
                "action": action,
                "to": to_status,
                "note": note or "",
            },
        )

        # Mark review item resolved
        conn.execute(
            """UPDATE review_queue
               SET state = 'Resolved', resolved_at = ?
               WHERE notification_id = ? AND state = 'Open'""",
            (repo.now_iso(), notification_id),
        )

    updated = repo.get_notification(conn, notification_id)
    model = Notification(
        notification_id=updated["notification_id"],
        idempotency_key=updated["idempotency_key"],
        decision_id=updated["decision_id"],
        recipient_id=updated["recipient_id"],
        kind=updated["kind"],
        work_ids=updated["work_ids"],
        redacted=bool(updated.get("content", {}).get("redacted", False)),
        content=updated["content"],
        status=updated["status"],
        supersedes_id=updated.get("supersedes_id"),
        created_at=updated.get("created_at"),
        updated_at=updated.get("updated_at"),
        viewed_at=updated.get("viewed_at"),
        viewed_by=updated.get("viewed_by"),
    )
    org = orgcache.get_org(conn)
    decision = repo.get_decision(conn, model.decision_id)
    return visibility.restrict_notification(model, viewer, org, visibility.effective_visibility_for_viewer(decision, viewer, org)) if decision else model


def list_notifications(
    conn: sqlite3.Connection,
    viewer: Employee,
    mine: bool = True,
    decision_id: str | None = None,
    status: str | None = None,
) -> list[Notification]:
    """List notifications.

    mine=True: only recipient == viewer.
    mine=False: filter via visibility.visible_notifications over the requested decisions.
    """
    org = orgcache.get_org(conn)
    recipient_id = viewer.employee_id if mine else None

    raw = repo.list_notifications(conn, decision_id=decision_id, recipient_id=recipient_id, status=status)
    models = [
        Notification(
            notification_id=n["notification_id"],
            idempotency_key=n["idempotency_key"],
            decision_id=n["decision_id"],
            recipient_id=n["recipient_id"],
            kind=n["kind"],
            work_ids=n["work_ids"],
            redacted=bool(n.get("content", {}).get("redacted", False)),
            content=n["content"],
            status=n["status"],
            supersedes_id=n.get("supersedes_id"),
            created_at=n.get("created_at"),
            updated_at=n.get("updated_at"),
            viewed_at=n.get("viewed_at"),
            viewed_by=n.get("viewed_by"),
        )
        for n in raw
    ]

    if mine:
        return [
            safe for model in models
            if (decision := repo.get_decision(conn, model.decision_id)) is not None
            and (safe := visibility.restrict_notification(
                model, viewer, org, visibility.effective_visibility_for_viewer(decision, viewer, org)
            )) is not None
        ]

    # Group by decision and apply visible_notifications
    res: list[Notification] = []
    by_dec: dict[str, list[Notification]] = {}
    for m in models:
        by_dec.setdefault(m.decision_id, []).append(m)

    for d_id, notifs in by_dec.items():
        dec = repo.get_decision(conn, d_id)
        if not dec:
            continue
        filtered = visibility.visible_notifications(notifs, dec, viewer, org)
        res.extend(filtered)

    return res


def mark_viewed(
    conn: sqlite3.Connection,
    notification_id: str,
    viewer: Employee,
) -> Notification:
    """Record first-viewed timestamp and viewer for a notification without changing status."""
    with tx(conn):
        notif_row = repo.get_notification(conn, notification_id)
        if notif_row is None:
            raise ApiError(404, "not_found", f"Notification {notification_id} not found")

        if viewer.employee_id != notif_row["recipient_id"]:
            raise ApiError(
                403,
                "forbidden",
                "Only the notification recipient can mark it viewed",
            )

        if not notif_row.get("viewed_at"):
            viewed_ts = repo.now_iso()
            repo.update_notification(
                conn,
                notification_id,
                viewed_at=viewed_ts,
                viewed_by=viewer.employee_id,
            )
            repo.append_audit(
                conn,
                notif_row["decision_id"],
                "viewed",
                viewer.employee_id,
                {"notification": notification_id, "viewed_at": viewed_ts},
            )

    updated = repo.get_notification(conn, notification_id)
    assert updated is not None
    model = Notification(
        notification_id=updated["notification_id"],
        idempotency_key=updated["idempotency_key"],
        decision_id=updated["decision_id"],
        recipient_id=updated["recipient_id"],
        kind=updated["kind"],
        work_ids=updated["work_ids"],
        redacted=bool(updated.get("content", {}).get("redacted", False)),
        content=updated["content"],
        status=updated["status"],
        supersedes_id=updated.get("supersedes_id"),
        created_at=updated.get("created_at"),
        updated_at=updated.get("updated_at"),
        viewed_at=updated.get("viewed_at"),
        viewed_by=updated.get("viewed_by"),
    )
    org = orgcache.get_org(conn)
    decision = repo.get_decision(conn, model.decision_id)
    return visibility.restrict_notification(model, viewer, org, visibility.effective_visibility_for_viewer(decision, viewer, org)) if decision else model
