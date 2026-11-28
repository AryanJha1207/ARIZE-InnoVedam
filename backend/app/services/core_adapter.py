"""B2 boundary adapters for calling B1 without changing frozen API schemas."""
from __future__ import annotations

from typing import Any

from app.core import Org as CoreOrg
from app.core.models import NotificationContent


def org_to_core(org: Any) -> CoreOrg:
    """Map the DB-backed Pydantic Org into B1's canonical mapping Org."""
    employees = {item.employee_id: item.model_dump() for item in org.employees}
    work = {item.work_id: item.model_dump() for item in org.work_items}
    succ = {work_id: [] for work_id in work}
    raw_edges = []
    for edge in org.dependencies:
        if edge.relationship != "requires":
            continue
        if edge.prerequisite_work_id not in work or edge.dependent_work_id not in work:
            continue
        succ[edge.prerequisite_work_id].append(edge.dependent_work_id)
        raw_edges.append((edge.prerequisite_work_id, edge.dependent_work_id))
    for dependents in succ.values():
        dependents.sort()
    decisions = [item.model_dump() for item in org.decisions]
    return CoreOrg(employees=employees, work=work, succ=succ, decisions=decisions, raw_edges=raw_edges)


def notification_content_to_contract(content: NotificationContent) -> dict[str, Any]:
    """Map B1's safe content model into the existing Notification.content shape."""
    data = content.model_dump()
    if data["redacted"]:
        return {
            "redacted": True,
            "items": data["your_items"],
            "safe_context": data["safe_context"],
            "message": data["message"],
        }
    return {
        "redacted": False,
        "decision_type": data["decision_type"],
        "decision_text": data["decision_text"],
        "decider_id": data["decider_id"],
        "work_ids": [item["work_id"] for item in data["your_items"]],
        "message": data["message"],
    }
