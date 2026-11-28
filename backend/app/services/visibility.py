"""ONLY place that decides redaction."""
from __future__ import annotations

from typing import Any

from app.core.ingest import Org
from app.schemas import (
    AuditEvent,
    Decision,
    DecisionDetail,
    DecisionSummary,
    Employee,
    ImpactItem,
    Notification,
    ProgramGraph,
)

CLEARANCE_RANK = {"Internal": 0, "Confidential": 1}


def rank(c: str) -> int:
    return CLEARANCE_RANK.get(c, 0)


def can_view(viewer: Employee, visibility: str) -> bool:
    """Return True if viewer's clearance allows viewing the given visibility."""
    return rank(viewer.clearance) >= rank(visibility)


def restrict_summary(summary: DecisionSummary, viewer: Employee) -> DecisionSummary:
    """Redact confidential decision summary for internal clearance viewers."""
    if not can_view(viewer, summary.visibility):
        return summary.model_copy(
            update={
                "decision_text": "Confidential decision",
                "text": "Confidential decision",
                "decision_type": "Other",
                "decider_id": "REDACTED",
                "root_work_id": "REDACTED",
            }
        )
    return summary


def restrict_decision(decision: Decision, viewer: Employee) -> Decision:
    """Redact confidential decision model for internal clearance viewers."""
    if not can_view(viewer, decision.visibility):
        return decision.model_copy(
            update={
                "decision_text": "Confidential decision",
                "decision_type": "Other",
                "decider_id": "REDACTED",
                "root_work_id": "REDACTED",
            }
        )
    return decision


def restrict_detail(detail: DecisionDetail, viewer: Employee, org: Org | None = None) -> DecisionDetail:
    """Redact confidential decision detail for internal clearance viewers."""
    if not can_view(viewer, detail.visibility):
        # Only include impacts owned by the viewer, with path stripped to the item itself
        filtered_impacts = [
            item.model_copy(
                update={
                    "reason": "Affected by a confidential decision",
                    "path": [item.work_id],
                    "via_work_id": None,
                }
            )
            for item in detail.impacts
            if item.owner_id == viewer.employee_id
        ]

        filtered_notifications = [
            n for n in detail.notifications if n.recipient_id == viewer.employee_id
        ]

        viewer_is_recipient = any(item.owner_id == viewer.employee_id for item in detail.impacts) or any(
            n.recipient_id == viewer.employee_id for n in detail.notifications
        )

        return detail.model_copy(
            update={
                "decision_text": "Confidential decision",
                "text": "Confidential decision",
                "decision_type": "Other",
                "decider_id": "REDACTED",
                "root_work_id": "REDACTED",
                "impacts": filtered_impacts,
                "notifications": filtered_notifications,
                "excluded": [],
                "recipients": [viewer.employee_id] if viewer_is_recipient else [],
                "review_items": [],
                "note": "Restricted view: confidential decision" if detail.note is None else detail.note,
            }
        )
    return detail


def visible_notifications(
    notifs: list[Notification],
    decision: Any,
    viewer: Employee,
    org: Org | None = None,
) -> list[Notification]:
    """Filter notifications: recipients see own; decider/manager see all if cleared."""
    decider_id = decision.get("decider_id") if isinstance(decision, dict) else getattr(decision, "decider_id", None)
    dec_vis = decision.get("visibility") if isinstance(decision, dict) else getattr(decision, "visibility", "Internal")

    is_decider = decider_id == viewer.employee_id

    is_manager = False
    if org and decider_id:
        decider_emp = org.employees_by_id.get(decider_id)
        if decider_emp and decider_emp.manager_id == viewer.employee_id:
            is_manager = True

    if (is_decider or is_manager) and can_view(viewer, dec_vis):
        return notifs

    return [n for n in notifs if n.recipient_id == viewer.employee_id]


def restrict_audit_event(
    ev: AuditEvent,
    decision_visibility: str,
    viewer: Employee,
) -> AuditEvent:
    """Redact audit event detail if viewer lacks clearance for the decision."""
    if decision_visibility and not can_view(viewer, decision_visibility):
        return ev.model_copy(update={"detail": {"redacted": True}})
    return ev


def restrict_graph(graph: ProgramGraph, viewer: Employee) -> ProgramGraph:
    """Restructure graph nodes when viewer lacks clearance."""
    nodes = []
    for node in graph.nodes:
        if not can_view(viewer, node.visibility):
            nodes.append(
                node.model_copy(
                    update={
                        "label": f"{node.id}: [Restricted]",
                        "impact_kind": None,
                    }
                )
            )
        else:
            nodes.append(node)
    return graph.model_copy(update={"nodes": nodes})
