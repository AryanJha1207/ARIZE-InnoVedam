"""Pydantic schemas for the Ripple Intelligence system."""
from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict


class Employee(BaseModel):
    model_config = ConfigDict(extra="forbid")

    employee_id: str
    team: str
    role: str
    manager_id: str | None = None
    clearance: Literal["Internal", "Confidential"]


class WorkItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    work_id: str
    program_id: str
    deliverable: str
    owner_id: str
    team: str
    status: Literal["Open", "Closed"]
    due_date: str
    visibility: Literal["Internal", "Confidential"]


class Dependency(BaseModel):
    model_config = ConfigDict(extra="forbid")

    dependent_work_id: str
    prerequisite_work_id: str
    relationship: str


class Decision(BaseModel):
    model_config = ConfigDict(extra="forbid")

    decision_id: str
    timestamp: str
    program_id: str
    root_work_id: str
    decider_id: str
    decision_type: str
    status: Literal["Draft", "Approved"]
    visibility: Literal["Internal", "Confidential"]
    reverses_id: str | None = None
    decision_text: str


class Rule(BaseModel):
    model_config = ConfigDict(extra="forbid")

    rule: str
    description: str


# --- Output / API schemas ---

class ImpactItem(BaseModel):
    work_id: str
    depth: int
    kind: Literal["root", "direct", "indirect"]
    via_work_id: str | None = None
    path: list[str]
    owner_id: str
    work_status: str
    notify_owner: bool
    reason: str


class Notification(BaseModel):
    notification_id: str
    idempotency_key: str
    decision_id: str
    recipient_id: str
    kind: Literal["action", "correction"]
    work_ids: list[str]
    redacted: bool
    content: dict[str, Any]
    status: str
    supersedes_id: str | None = None
    created_at: str | None = None
    updated_at: str | None = None
    viewed_at: str | None = None
    viewed_by: str | None = None


class AuditEvent(BaseModel):
    decision_id: str
    event: str
    actor: str
    detail: dict[str, Any]


class DecisionDetail(BaseModel):
    """Full decision detail including impact and notifications."""
    decision_id: str
    timestamp: str
    program_id: str
    root_work_id: str
    decider_id: str
    decision_type: str
    status: str
    visibility: str
    reverses_id: str | None = None
    decision_text: str
    text: str | None = None
    impacts: list[ImpactItem] = []
    notifications: list[Notification] = []
    audit_events: list[AuditEvent] = []
    note: str | None = None
    recipients: list[str] = []
    reverses: str | None = None
    reversed_by: str | None = None
    excluded: list[dict[str, Any]] = []
    review_items: list[dict[str, Any]] = []
    insights: dict[str, Any] | None = None

    def model_post_init(self, __context: Any) -> None:
        if self.text is None:
            self.text = self.decision_text


class DecisionSummary(BaseModel):
    decision_id: str
    timestamp: str
    program_id: str
    root_work_id: str
    decider_id: str
    decision_type: str
    status: str
    visibility: str
    reverses_id: str | None = None
    decision_text: str
    text: str | None = None

    def model_post_init(self, __context: Any) -> None:
        if self.text is None:
            self.text = self.decision_text


class CreateDecisionRequest(BaseModel):
    text: str
    visibility: Literal["Internal", "Confidential"] | None = None
    program_id: str | None = None
    root_work_id: str | None = None
    decision_type: str | None = None
    reverses_id: str | None = None


class Issue(BaseModel):
    code: str
    message: str
    severity: Literal["blocking", "warning"] = "warning"
    details: dict[str, Any] = {}


class ImportReport(BaseModel):
    ok: bool
    counts: dict[str, int]
    issues: list[Issue] = []


class OrgSummary(BaseModel):
    total_employees: int
    total_work_items: int
    total_dependencies: int
    total_decisions: int
    teams: list[str]
    programs: list[str]


class DashboardCounts(BaseModel):
    decisions_total: int
    decisions_approved: int
    decisions_draft: int
    actions_pending: int
    actions_acknowledged: int
    actions_in_progress: int
    actions_completed: int
    actions_withdrawn: int
    review_required: int


class GraphNode(BaseModel):
    id: str
    label: str
    status: str
    owner_id: str
    team: str
    visibility: str
    impact_kind: str | None = None


class GraphEdge(BaseModel):
    source: str
    target: str
    relationship: str = "requires"


class ProgramGraph(BaseModel):
    program_id: str
    nodes: list[GraphNode]
    edges: list[GraphEdge]


class InterpretResult(BaseModel):
    decision_type: str
    program_id: str | None = None
    root_work_id: str | None = None
    deliverable: str | None = None
    reverses_id: str | None = None
    instruction: str | None = None
    confidentiality_hint: Literal["Internal", "Confidential", "Unknown"] = "Internal"
    missing: list[str] = []
    confidence: float = 1.0


class ExplainResponse(BaseModel):
    decision_id: str
    summary: str
    affected_items_count: int
    recipients_count: int
    reasons: list[str] = []


class BenchmarkResult(BaseModel):
    total_decisions: int
    precision: float
    recall: float
    f1: float
    redaction_accuracy: float
    details: dict[str, Any] = {}


class ErrorDetail(BaseModel):
    code: str
    message: str
    details: dict[str, Any] = {}


class ErrorResponse(BaseModel):
    error: ErrorDetail
