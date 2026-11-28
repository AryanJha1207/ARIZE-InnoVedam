"""B2 persistence orchestration over the deterministic B1 impact and policy APIs."""
from __future__ import annotations

import sqlite3
from typing import Any

from app import repo
from app.core import (
    approval_gate,
    build_content as b1_build_content,
    discover_impact as b1_discover_impact,
    excluded_items as b1_excluded_items,
    notification_id,
    select_recipients as b1_select_recipients,
)
from app.core.actions import load_action_map, table_hash
from app.core import Org as CoreOrg
from app.schemas import ImpactItem
from app.services import core_adapter, messaging, orgcache
from app.services.core_adapter import notification_content_to_contract


def _as_core_org(org: Any) -> CoreOrg:
    return org if isinstance(org, CoreOrg) else core_adapter.org_to_core(org)


def discover_impact(org: Any, root_work_id: str) -> tuple[list[ImpactItem], list[dict[str, str]]]:
    """Compatibility wrapper returning B1 impact and excluded snapshots."""
    core_org = _as_core_org(org)
    impact = b1_discover_impact(core_org, root_work_id)
    excluded = [item.model_dump() for item in b1_excluded_items(core_org, root_work_id, impact)]
    return impact, excluded


def select_recipients(
    org: Any,
    impact_items: list[ImpactItem],
    decision: dict[str, Any] | None = None,
) -> dict[str, list[str]]:
    """Return sorted eligible recipient IDs and work IDs using B1 policy."""
    core_org = _as_core_org(org)
    decision_data = decision or {"decider_id": None}
    selected = b1_select_recipients(core_org, decision_data, impact_items)
    return {recipient: [item.work_id for item in items] for recipient, items in selected.items()}


def build_content(
    org: Any,
    decision: dict[str, Any],
    recipient_id: str,
    work_ids: list[str],
    redacted: bool | None = None,
    kind: str = "action",
) -> dict[str, Any]:
    """Compatibility wrapper that delegates content/redaction to B1 policy."""
    core_org = _as_core_org(org)
    work_ids = set(work_ids)
    items = [
        ImpactItem(
            work_id=work_id,
            depth=0,
            kind="root",
            path=[work_id],
            owner_id=core_org.work[work_id]["owner_id"],
            work_status=core_org.work[work_id]["status"],
            notify_owner=core_org.work[work_id]["status"] == "Open",
            reason="persisted notification scope",
        )
        for work_id in sorted(work_ids)
        if work_id in core_org.work
    ]
    content = b1_build_content(core_org, decision, recipient_id, items, kind=kind)
    return notification_content_to_contract(content)


def run_impact_pipeline(conn: sqlite3.Connection, decision: dict[str, Any], actor: str) -> None:
    """Run the B1 rules and persist their exact outputs in the caller's transaction."""
    if not conn.in_transaction:
        raise RuntimeError("run_impact_pipeline must be called inside a database transaction")
    decision_id = decision["decision_id"]
    persisted = repo.get_decision(conn, decision_id)
    if persisted is not None and persisted.get("processed"):
        return
    if not approval_gate(decision):
        repo.append_audit(conn, decision_id, "held_no_action", actor, {"reason": "draft"})
        return

    existing_events = {event["event"] for event in repo.list_audit(conn, decision_id=decision_id)}
    if "decision_received" not in existing_events:
        repo.append_audit(conn, decision_id, "decision_received", actor, {"status": decision.get("status")})
    if "approved" not in existing_events:
        repo.append_audit(conn, decision_id, "approved", actor, {"status": "Approved"})

    org = orgcache.get_core_org(conn)
    impact_items = b1_discover_impact(org, decision["root_work_id"])
    excluded = [
        item.model_dump()
        for item in b1_excluded_items(org, decision["root_work_id"], impact_items)
    ]
    repo.save_impact(conn, decision_id, impact_items, excluded)
    repo.append_audit(conn, decision_id, "impact_computed", actor, {"count": len(impact_items)})

    for recipient_id, items in b1_select_recipients(org, decision, impact_items).items():
        content_model = b1_build_content(org, decision, recipient_id, items, kind="action")
        content = notification_content_to_contract(content_model)
        is_redacted = content_model.redacted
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
        content["message"] = messaging.finalize_message(content, guard_tokens)

        key = notification_id(decision_id, recipient_id, "action")
        if repo.notification_exists(conn, key):
            continue
        notification_pk = repo.next_id(conn, "notification", "N{:04d}")
        inserted = repo.insert_notification(
            conn=conn,
            notification_id=notification_pk,
            decision_id=decision_id,
            recipient_id=recipient_id,
            kind="action",
            work_ids=[item.work_id for item in items],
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
                    "recipient": recipient_id,
                    "redacted": is_redacted,
                    "kind": "action",
                    "work_ids": [item.work_id for item in items],
                    "table_hash": table_hash(load_action_map()),
                },
            )

    repo.update_decision(conn, decision_id, processed=1, status="Approved")
