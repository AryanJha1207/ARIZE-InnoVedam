"""Compatibility bridge to B2's authoritative backend/app/schemas.py."""
from __future__ import annotations

from typing import Literal, Optional
from pydantic import BaseModel

from app.schemas import (
    BenchmarkResult,
    DecisionDetail,
    ExplainResponse,
    InterpretResult,
)

Visibility = Literal["Internal", "Confidential"]
DecisionType = Literal[
    "Budget revision",
    "Reschedule",
    "Cancel",
    "Suspend",
    "Scope change",
    "Reverse",
    "Other",
]


class InterpretRequest(BaseModel):
    text: str
    visibility: Optional[Visibility] = None


class ItemRef(BaseModel):
    work_id: str
    deliverable: str
    program_id: str
    due_date: str


class NotificationContent(BaseModel):
    redacted: bool
    your_items: list[ItemRef] = []
    decision_type: Optional[str] = None
    decision_text: Optional[str] = None
    decider_id: Optional[str] = None
    safe_context: Optional[str] = None
    message: str


__all__ = [
    "BenchmarkResult",
    "DecisionDetail",
    "DecisionType",
    "ExplainResponse",
    "InterpretRequest",
    "InterpretResult",
    "ItemRef",
    "NotificationContent",
    "Visibility",
]
