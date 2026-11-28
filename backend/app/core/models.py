"""B1-owned value objects and explicit adapters for the shared API schemas."""
from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel


class CoreIssue(BaseModel):
    """Validation/review issue with a stable source reference for B1 callers."""
    severity: Literal["blocking", "warning"] = "warning"
    code: str
    message: str
    ref: str | None = None


class ExcludedItem(BaseModel):
    """Work item in the root program not reached by impact traversal."""
    work_id: str
    reason: str


class ItemRef(BaseModel):
    """Notification-safe descriptor for one visible work item."""
    work_id: str
    deliverable: str
    program_id: str
    due_date: str


class NotificationContent(BaseModel):
    """Deterministic notification body produced by B1 policy logic."""
    redacted: bool
    your_items: list[ItemRef]
    message: str
    decision_type: str | None = None
    decision_text: str | None = None
    decider_id: str | None = None
    safe_context: str | None = None


def issue_to_api(issue: CoreIssue) -> dict[str, Any]:
    """Map B1's source reference onto the current shared Issue.details contract."""
    return {
        "severity": issue.severity,
        "code": issue.code,
        "message": issue.message,
        "details": ({"ref": issue.ref} if issue.ref is not None else {}),
    }
