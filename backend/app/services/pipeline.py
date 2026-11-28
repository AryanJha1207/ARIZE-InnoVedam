"""Impact discovery and notification pipeline (R1–R4)."""
from __future__ import annotations

import hashlib
import sqlite3
from collections import deque
from typing import Any, Literal

from app import repo
from app.core.ingest import Org
from app.schemas import ImpactItem
from app.services import messaging, orgcache, visibility


def discover_impact(org: Org, root_work_id: str) -> tuple[list[ImpactItem], list[dict[str, str]]]:
    """BFS traversal following prerequisite -> dependent transitively.

    Returns (impact_items, excluded_items).
    """
    root_work = org.work_items_by_id.get(root_work_id)
    if root_work is None:
        raise ValueError(f"Unknown root work item {root_work_id}")

    items: list[ImpactItem] = []
    visited: set[str] = set()

    queue: deque[tuple[str, int, str | None, list[str]]] = deque()
    queue.append((root_work_id, 0, None, [root_work_id]))
    visited.add(root_work_id)

    while queue:
        wid, depth, via, path = queue.popleft()
        work = org.work_items_by_id.get(wid)
        if work is None:
            continue

        if depth == 0:
            kind: Literal["root", "direct", "indirect"] = "root"
        elif depth == 1:
            kind = "direct"
        else:
            kind = "indirect"

        notify = work.status == "Open"
        reason = " -> ".join(path) if depth > 0 else "root"

        items.append(
            ImpactItem(
                work_id=wid,
                depth=depth,
                kind=kind,
                via_work_id=via,
                path=path,
                owner_id=work.owner_id,
                work_status=work.status,
                notify_owner=notify,
                reason=reason,
            )
        )

        for dep_wid in org.graph.get(wid, []):
            if dep_wid not in visited:
                visited.add(dep_wid)
                queue.append((dep_wid, depth + 1, wid, path + [dep_wid]))

    # Excluded items in the same program not reached from root
    excluded = [
        {"work_id": w.work_id, "reason": "no dependency path from root"}
        for w in org.work_items
        if w.program_id == root_work.program_id and w.work_id not in visited
    ]

    return items, excluded


def select_recipients(org: Org, impact_items: list[ImpactItem]) -> dict[str, list[str]]:
    """Return {recipient_id: [work_ids]} for Open affected work items."""
    recipients: dict[str, list[str]] = {}
    for item in impact_items:
        if item.notify_owner:
            recipients.setdefault(item.owner_id, []).append(item.work_id)
    return recipients


def build_content(
    org: Org,
    decision: dict[str, Any],
    recipient_id: str,
    work_ids: list[str],
    redacted: bool,
) -> dict[str, Any]:
    """Construct notification content payload with redaction if needed."""
    if redacted:
        items_info = []
        for wid in work_ids:
            w = org.work_items_by_id.get(wid)
            if w:
                items_info.append({
                    "work_id": w.work_id,
                    "deliverable": w.deliverable,
                    "program_id": w.program_id,
                    "due_date": w.due_date,
                })
        return {
            "redacted": True,
            "items": items_info,
            "safe_context": "A confidential decision affects the work items listed. Review them with your manager.",
        }
    else:
        return {
            "redacted": False,
            "decision_type": decision.get("decision_type", "Decision"),
            "decision_text": decision.get("decision_text", ""),
            "decider_id": decision.get("decider_id", ""),
            "work_ids": work_ids,
        }


def run_impact_pipeline(conn: sqlite3.Connection, decision: dict[str, Any], actor: str) -> None:
    """Execute impact discovery, persistence, recipient notifications and audit logging.

    Must be called inside an open transaction.
    """
    decision_id = decision["decision_id"]
    org = orgcache.get_org(conn)

    # 1. Impact discovery (R2)
    impact_items, excluded = discover_impact(org, decision["root_work_id"])
    repo.save_impact(conn, decision_id, impact_items, excluded)
    repo.append_audit(
        conn,
        decision_id,
        "impact_computed",
        actor,
        {"count": len(impact_items)},
    )

    # 2. Recipient selection (R3) & Notifications
    recipients = select_recipients(org, impact_items)

    for r_id, w_ids in recipients.items():
        recipient_emp = org.employees_by_id.get(r_id)
        if not recipient_emp:
            continue

        is_redacted = not visibility.can_view(recipient_emp, decision["visibility"])
        content = build_content(org, decision, r_id, w_ids, is_redacted)

        # Confidential facts guard for message rendering
        guard_tokens = (
            [
                decision.get("decision_text", ""),
                decision.get("decision_type", ""),
                decision.get("decider_id", ""),
                decision.get("root_work_id", ""),
            ]
            if is_redacted
            else []
        )

        message = messaging.finalize_message(content, guard_tokens)
        content["message"] = message

        key = hashlib.sha256(f"{decision_id}|{r_id}|action".encode()).hexdigest()

        # Idempotency check: don't burn IDs if already existing
        if not repo.notification_exists(conn, key):
            nid = repo.next_id(conn, "notification", "N{:04d}")
            inserted = repo.insert_notification(
                conn=conn,
                notification_id=nid,
                decision_id=decision_id,
                recipient_id=r_id,
                kind="action",
                work_ids=w_ids,
                status="Pending",
                content=content,
                idempotency_key=key,
            )
            if inserted:
                repo.append_audit(
                    conn,
                    decision_id,
                    "notification_created",
                    "system",
                    {
                        "recipient": r_id,
                        "redacted": is_redacted,
                        "kind": "action",
                        "work_ids": w_ids,
                    },
                )

    repo.update_decision(conn, decision_id, processed=1, status="Approved")
