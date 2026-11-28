"""ONLY place that decides redaction."""
from __future__ import annotations

from typing import Any

from app.core.ingest import Org
from app.core import CLEARANCE_RANK as B1_CLEARANCE_RANK, can_view as b1_can_view
from app.core.insights import restrict_insights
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

CLEARANCE_RANK = B1_CLEARANCE_RANK


def rank(clearance: str) -> int:
    return CLEARANCE_RANK.get(clearance, -1)


def can_view(viewer: Employee, visibility: str) -> bool:
    """Use B1's fail-closed clearance comparison at the API boundary."""
    return b1_can_view(viewer.clearance, visibility)


def viewer_can_view_decision(decision: Any, viewer: Employee, org: Org | None = None) -> bool:
    """Require clearance for both the decision and its root work item."""
    get = decision.get if isinstance(decision, dict) else lambda key, default=None: getattr(decision, key, default)
    if not can_view(viewer, get("visibility", "Unknown")):
        return False
    root_id = get("root_work_id")
    if org is None:
        return True
    if root_id is None:
        return False
    root = org.work_items_by_id.get(root_id)
    return root is not None and can_view(viewer, root.visibility)


def effective_visibility_for_viewer(decision: Any, viewer: Employee, org: Org | None = None) -> str:
    """Return an unviewable marker when decision or root clearance is insufficient."""
    get = decision.get if isinstance(decision, dict) else lambda key, default=None: getattr(decision, key, default)
    visibility = get("visibility", "Unknown")
    return visibility if viewer_can_view_decision(decision, viewer, org) else "Unknown"


def restrict_summary(summary: DecisionSummary, viewer: Employee, org: Org | None = None) -> DecisionSummary:
    """Redact decisions whose own or root-item visibility exceeds the viewer."""
    if not viewer_can_view_decision(summary, viewer, org):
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
    decision_restricted = not viewer_can_view_decision(detail, viewer, org)
    filtered_impacts = []
    for item in detail.impacts:
        work = org.work_items_by_id.get(item.work_id) if org is not None else None
        # If the work item cannot be found in the current org cache, fail closed.
        item_visible = (work is None and org is None) or (work is not None and can_view(viewer, work.visibility))
        if not item_visible or (decision_restricted and item.owner_id != viewer.employee_id):
            continue
        path_visible = all(
            (path_work := org.work_items_by_id.get(work_id)) is not None
            and can_view(viewer, path_work.visibility)
            for work_id in item.path
        ) if org is not None else False
        if decision_restricted or not path_visible:
            filtered_impacts.append(item.model_copy(update={
                "reason": "Affected by a confidential decision" if decision_restricted else "Affected work item",
                "path": [item.work_id],
                "via_work_id": None,
            }))
        else:
            filtered_impacts.append(item)

    visible_excluded = []
    if org is not None:
        for excluded in detail.excluded:
            work = org.work_items_by_id.get(excluded.get("work_id"))
            if work is not None and can_view(viewer, work.visibility):
                visible_excluded.append(excluded)

    if not decision_restricted:
        # Other recipients' notifications are omitted if their scope contains a
        # work item the viewer is not cleared to see.
        visible_notifications_for_items = []
        for notification in detail.notifications:
            if notification.recipient_id == viewer.employee_id:
                visible_notifications_for_items.append(notification)
                continue
            if org is None or all(
                (item := org.work_items_by_id.get(work_id)) is not None
                and can_view(viewer, item.visibility)
                for work_id in notification.work_ids
            ):
                visible_notifications_for_items.append(notification)
        visible_recipient_ids = sorted({n.recipient_id for n in visible_notifications_for_items})
        return detail.model_copy(update={
            "impacts": filtered_impacts,
            "excluded": visible_excluded,
            "notifications": visible_notifications_for_items,
            "recipients": visible_recipient_ids,
        })

    filtered_notifications = [n for n in detail.notifications if n.recipient_id == viewer.employee_id]
    viewer_is_recipient = any(item.owner_id == viewer.employee_id for item in filtered_impacts) or any(
        n.recipient_id == viewer.employee_id for n in filtered_notifications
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
            "insights": restrict_insights(detail.insights, viewer.employee_id),
            "note": "Restricted view: confidential decision" if detail.note is None else detail.note,
        }
    )


def restrict_notification(
    notification: Notification,
    viewer: Employee,
    org: Org,
    decision_visibility: str,
) -> Notification | None:
    """Apply recipient, decision, and item clearance to one notification."""
    is_recipient = notification.recipient_id == viewer.employee_id
    work_ids = list(notification.work_ids)
    visible_ids = [
        work_id for work_id in work_ids
        if (work := org.work_items_by_id.get(work_id)) is not None and can_view(viewer, work.visibility)
    ]
    decision_visible = can_view(viewer, decision_visibility)
    all_items_visible = len(visible_ids) == len(work_ids)
    if not is_recipient and (not decision_visible or not all_items_visible):
        return None
    if decision_visible and all_items_visible:
        return notification

    # Only a recipient may see a safe, filtered version of their own notice.
    if not is_recipient:
        return None
    descriptors = []
    for work_id in visible_ids:
        work = org.work_items_by_id[work_id]
        if work.owner_id != viewer.employee_id:
            continue
        descriptors.append({
            "work_id": work_id,
            "deliverable": work.deliverable,
            "program_id": work.program_id,
            "due_date": work.due_date,
        })
    safe_context = "A confidential decision affects the work items listed. Review them with your manager."
    safe_message = "A confidential decision affects the work items listed. Review them with your manager."
    return notification.model_copy(update={
        "work_ids": [item["work_id"] for item in descriptors],
        "redacted": True,
        "content": {
            "redacted": True,
            "items": descriptors,
            "safe_context": safe_context,
            "message": safe_message,
        },
    })


def visible_notifications(
    notifs: list[Notification],
    decision: Any,
    viewer: Employee,
    org: Org | None = None,
) -> list[Notification]:
    """Filter notifications: recipients see own; decider/manager see all if cleared."""
    get = decision.get if isinstance(decision, dict) else lambda key, default=None: getattr(decision, key, default)
    decider_id = get("decider_id")
    effective_visibility = effective_visibility_for_viewer(decision, viewer, org)

    is_decider = decider_id == viewer.employee_id

    is_manager = False
    if org and decider_id:
        decider_emp = org.employees_by_id.get(decider_id)
        if decider_emp and decider_emp.manager_id == viewer.employee_id:
            is_manager = True

    if (is_decider or is_manager) and viewer_can_view_decision(decision, viewer, org):
        candidates = notifs
    else:
        candidates = [n for n in notifs if n.recipient_id == viewer.employee_id]
    if org is None:
        return candidates
    return [
        safe for n in candidates
        if (safe := restrict_notification(n, viewer, org, effective_visibility)) is not None
    ]


def restrict_audit_event(
    ev: AuditEvent,
    decision_visibility: str,
    viewer: Employee,
    org: Org | None = None,
    root_work_id: str | None = None,
) -> AuditEvent:
    """Redact audit details for decision, root, or item-level restricted facts."""
    if decision_visibility and not can_view(viewer, decision_visibility):
        return ev.model_copy(update={"detail": {"redacted": True}})
    if root_work_id is not None and org is not None:
        root = org.work_items_by_id.get(root_work_id)
        if root is None or not can_view(viewer, root.visibility):
            return ev.model_copy(update={"detail": {"redacted": True}})
    if org is not None:
        hidden_ids = [
            work_id for work_id, item in org.work_items_by_id.items()
            if not can_view(viewer, item.visibility)
        ]
        serialized = str(ev.detail)
        if any(work_id and work_id in serialized for work_id in hidden_ids):
            return ev.model_copy(update={"detail": {"redacted": True}})
    return ev


def restrict_graph(graph: ProgramGraph, viewer: Employee) -> ProgramGraph:
    """Remove hidden nodes and incident edges so IDs and owners are not leaked."""
    visible_nodes = [node for node in graph.nodes if can_view(viewer, node.visibility)]
    visible_ids = {node.id for node in visible_nodes}
    visible_edges = [edge for edge in graph.edges if edge.source in visible_ids and edge.target in visible_ids]
    return graph.model_copy(update={"nodes": visible_nodes, "edges": visible_edges})
