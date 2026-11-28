"""Pydantic schemas for the Ripple Intelligence system."""
from __future__ import annotations

from datetime import datetime
from typing import Literal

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
    content: dict
    status: str
    supersedes_id: str | None = None


class AuditEvent(BaseModel):
    decision_id: str
    event: str
    actor: str
    detail: dict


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
    impacts: list[ImpactItem] = []
    notifications: list[Notification] = []
    audit_events: list[AuditEvent] = []
