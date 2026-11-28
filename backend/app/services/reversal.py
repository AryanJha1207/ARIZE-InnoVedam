"""B2 persistence of reversal plans produced by B1's pure R5 planner."""
from __future__ import annotations

import json
import sqlite3
from typing import Any

from app import repo
from app.core import NotifLite, notification_id, plan_reversal
from app.core import build_content as b1_build_content
from app.services import messaging, orgcache
from app.services.core_adapter import notification_content_to_contract
from app.services.errors import ApiError


def apply_reversal(conn: sqlite3.Connection, reversal_decision: dict[str, Any], actor: str) -> None:
    """Apply a B1 reversal plan and every resulting write in the caller's transaction."""
    if not conn.in_transaction:
        raise RuntimeError("apply_reversal must be called inside a database transaction")
    rev_id = reversal_decision["decision_id"]
    target_id = reversal_decision.get("reverses_id")
    if not target_id:
        raise ApiError(400, "bad_request", "Reversal decision must specify reverses_id")

    reversal_row = repo.get_decision(conn, rev_id)
    if reversal_row is not None and reversal_row.get("processed"):
        return
    target = repo.get_decision(conn, target_id)
    if target is None:
        raise ApiError(409, "conflict", f"Target decision {target_id} not found")

    existing_events = {event["event"] for event in repo.list_audit(conn, decision_id=rev_id)}
    if "decision_received" not in existing_events:
        repo.append_audit(conn, rev_id, "decision_received", actor, {"status": reversal_decision.get("status")})
    if "approved" not in existing_events:
        repo.append_audit(conn, rev_id, "approved", actor, {"status": reversal_decision.get("status")})

    # Stored impact is the reversal source of truth. Never recalculate it here.
    target_impact = repo.load_impact(conn, target_id)
    action_rows = repo.list_notifications(conn, decision_id=target_id, kind="action")
    target_is_reversal = target.get("decision_type") == "Reverse" or bool(target.get("reverses_id"))
    plan = plan_reversal(
        target["status"],
        target_impact,
        [
            NotifLite(
                notification_id=row["notification_id"],
                recipient_id=row["recipient_id"],
                status=row["status"],
                work_ids=list(row["work_ids"]),
                kind=row["kind"],
            )
            for row in action_rows
        ],
        target_is_reversal=target_is_reversal,
    )

    if plan.review_reason:
        review_id = repo.next_id(conn, "review", "R{:04d}")
        repo.insert_review(
            conn,
            review_id=review_id,
            decision_id=rev_id,
            notification_id=None,
            reason=plan.review_reason,
            state="Open",
        )
        repo.append_audit(conn, rev_id, "reversal_needs_review", actor, {"reason": plan.review_reason})
        repo.update_decision(conn, rev_id, processed=1)
        return

    org = orgcache.get_core_org(conn)
    repo.save_impact(conn, rev_id, target_impact, [])

    rows_by_id = {row["notification_id"]: row for row in action_rows}
    before_by_id = {notification_id: before for notification_id, before, _ in plan.status_updates}
    after_by_id = {notification_id: after for notification_id, _, after in plan.status_updates}
    for notification_pk, before, after in plan.status_updates:
        row = rows_by_id[notification_pk]
        history = list(row.get("history", []))
        history.append(f"Status changed from {before} to {after}")
        repo.update_notification(conn, notification_pk, status=after, history_json=json.dumps(history))
        repo.insert_action_log(
            conn,
            notification_pk,
            from_status=before,
            to_status=after,
            actor="system",
            note="Reconciled on reversal",
        )
        if after == "ReviewRequired":
            review_id = repo.next_id(conn, "review", "R{:04d}")
            repo.insert_review(
                conn,
                review_id=review_id,
                decision_id=rev_id,
                notification_id=notification_pk,
                reason=f"Reversal of {target_id} needs review: action was {before}",
                state="Open",
            )
            repo.append_audit(
                conn,
                rev_id,
                "reversal_needs_review",
                "system",
                {"notification": notification_pk, "prior_status": before},
            )

    for recipient_id, items, supersedes_id in plan.corrections:
        original = rows_by_id[supersedes_id]
        work_ids = list(original["work_ids"])
        key = notification_id(rev_id, recipient_id, "correction")
        if repo.notification_exists(conn, key):
            continue

        content_model = b1_build_content(org, reversal_decision, recipient_id, items, kind="correction")
        content = notification_content_to_contract(content_model)
        guard_tokens = (
            [
                reversal_decision.get("decision_text", ""),
                reversal_decision.get("decision_type", ""),
                reversal_decision.get("decider_id", ""),
                reversal_decision.get("root_work_id", ""),
            ]
            if content_model.redacted
            else []
        )
        content["message"] = messaging.finalize_message(content, guard_tokens)
        notification_pk = repo.next_id(conn, "notification", "N{:04d}")
        inserted = repo.insert_notification(
            conn=conn,
            notification_id=notification_pk,
            decision_id=rev_id,
            recipient_id=recipient_id,
            kind="correction",
            work_ids=work_ids,
            status="Pending",
            content=content,
            idempotency_key=key,
            supersedes_id=supersedes_id,
        )
        if inserted:
            before_status = before_by_id.get(supersedes_id, original["status"])
            after_status = after_by_id.get(supersedes_id, before_status)
            repo.append_audit(
                conn,
                rev_id,
                "action_reconciled",
                "system",
                {
                    "notification": supersedes_id,
                    "correction_notification": notification_pk,
                    "from": before_status,
                    "to": after_status,
                    "recipient": recipient_id,
                },
            )

    repo.update_decision(conn, target_id, status="Reversed")
    repo.update_decision(conn, rev_id, processed=1)
