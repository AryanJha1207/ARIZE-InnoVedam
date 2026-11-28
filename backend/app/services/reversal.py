"""Reversal service implementation (R5).

Reuses stored scope, reconciles prior action notifications, and emits
correction notifications to all original recipients.
"""
from __future__ import annotations

import hashlib
import json
import sqlite3
from typing import Any

from app import repo
from app.core.ingest import Org
from app.services import messaging, orgcache, pipeline, visibility
from app.services.errors import ApiError


def apply_reversal(conn: sqlite3.Connection, reversal_decision: dict[str, Any], actor: str) -> None:
    """Apply reversal inside an existing open transaction.

    R5 semantics:
    - Target must be Approved and processed.
    - Idempotent on replay: if target already Reversed, do nothing.
    - Reuses the STORED scope of target (never recomputes impact).
    - Prior action notifications: Pending -> Withdrawn;
      Acknowledged/InProgress/Completed/Blocked -> ReviewRequired (+ review item).
    - Creates one correction notification per original recipient in original recipient order.
    - Redacted using reversal's own visibility.
    """
    rev_id = reversal_decision["decision_id"]
    target_id = reversal_decision.get("reverses_id")
    if not target_id:
        raise ApiError(400, "bad_request", "Reversal decision must specify reverses_id")

    target = repo.get_decision(conn, target_id)
    if not target:
        raise ApiError(409, "conflict", f"Target decision {target_id} not found")

    if target["status"] != "Approved" or not target["processed"]:
        if target["status"] == "Reversed":
            # Idempotent replay
            return
        raise ApiError(409, "conflict", f"Target {target_id} is not an Approved, processed decision")

    org = orgcache.get_org(conn)

    # 1. Load STORED scope (NEVER discover_impact)
    impact_items = repo.load_impact(conn, target_id)
    # Save the exact same impacts for the reversal decision
    repo.save_impact(conn, rev_id, impact_items, [])

    repo.append_audit(
        conn,
        rev_id,
        "impact_computed",
        actor,
        {"count": len(impact_items)},
    )

    # 2. Reconcile existing action notifications of target
    actions = repo.list_notifications(conn, decision_id=target_id, kind="action")
    action_by_rcpt: dict[str, dict[str, Any]] = {}

    for notif in actions:
        nid = notif["notification_id"]
        status = notif["status"]
        action_by_rcpt[notif["recipient_id"]] = notif

        if status == "Pending":
            new_status = "Withdrawn"
            history = list(notif.get("history", []))
            history.append(f"Status changed from {status} to {new_status}")
            repo.update_notification(
                conn,
                nid,
                status=new_status,
                history_json=json.dumps(history),
            )
            repo.insert_action_log(
                conn,
                nid,
                from_status=status,
                to_status=new_status,
                actor="system",
                note="Reconciled on reversal",
            )
            repo.append_audit(
                conn,
                rev_id,
                "action_reconciled",
                "system",
                {"notification": nid, "from": status, "to": new_status},
            )

        elif status in ("Acknowledged", "InProgress", "Completed", "Blocked"):
            new_status = "ReviewRequired"
            history = list(notif.get("history", []))
            history.append(f"Status changed from {status} to {new_status}")
            repo.update_notification(
                conn,
                nid,
                status=new_status,
                history_json=json.dumps(history),
            )
            repo.insert_action_log(
                conn,
                nid,
                from_status=status,
                to_status=new_status,
                actor="system",
                note="Reconciled on reversal: action already started",
            )
            repo.append_audit(
                conn,
                rev_id,
                "action_reconciled",
                "system",
                {"notification": nid, "from": status, "to": new_status},
            )

            # Insert into review queue
            review_id = repo.next_id(conn, "review", "R{:04d}")
            recipient = notif["recipient_id"]
            repo.insert_review(
                conn,
                review_id=review_id,
                decision_id=rev_id,
                notification_id=nid,
                reason=f"Reversal of {target_id} needs review: {recipient} already {status}",
                state="Open",
            )
            repo.append_audit(
                conn,
                rev_id,
                "reversal_needs_review",
                "system",
                {"notification": nid, "recipient": recipient, "prior_status": status},
            )

    # 3. Create one correction notification per original recipient in original recipient order
    # Stored notifications define original recipient order
    for notif in actions:
        r_id = notif["recipient_id"]
        w_ids = notif["work_ids"]
        recipient_emp = org.employees_by_id.get(r_id)
        if not recipient_emp:
            continue

        # Clearance check against reversal's own visibility
        is_redacted = not visibility.can_view(recipient_emp, reversal_decision["visibility"])
        content = pipeline.build_content(org, reversal_decision, r_id, w_ids, is_redacted)

        guard_tokens = (
            [
                reversal_decision.get("decision_text", ""),
                reversal_decision.get("decision_type", ""),
                reversal_decision.get("decider_id", ""),
                reversal_decision.get("root_work_id", ""),
            ]
            if is_redacted
            else []
        )
        content["message"] = messaging.finalize_message(content, guard_tokens)

        # Mirroring fixtures and engine: correction key uses reversal decision id
        key = hashlib.sha256(f"{rev_id}|{r_id}|correction".encode()).hexdigest()

        if not repo.notification_exists(conn, key):
            nid = repo.next_id(conn, "notification", "N{:04d}")
            inserted = repo.insert_notification(
                conn=conn,
                notification_id=nid,
                decision_id=rev_id,
                recipient_id=r_id,
                kind="correction",
                work_ids=w_ids,
                status="Pending",
                content=content,
                idempotency_key=key,
                supersedes_id=notif["notification_id"],
            )
            if inserted:
                repo.append_audit(
                    conn,
                    rev_id,
                    "notification_created",
                    "system",
                    {
                        "recipient": r_id,
                        "redacted": is_redacted,
                        "kind": "correction",
                        "work_ids": w_ids,
                    },
                )

    # 4. Update target decision status to Reversed and mark reversal as processed
    repo.update_decision(conn, target_id, status="Reversed")
    repo.update_decision(conn, rev_id, processed=1)
