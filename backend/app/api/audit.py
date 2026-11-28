"""Audit logs router: list audit events with clearance-based redaction."""
from __future__ import annotations

import sqlite3
from typing import Optional

from fastapi import APIRouter, Depends, Query

from app import repo
from app.db import get_db
from app.schemas import AuditEvent, Employee
from app.services import visibility
from app.services.auth import require_user

router = APIRouter(prefix="/api/audit")


@router.get("", response_model=list[AuditEvent])
def get_audit(
    decision_id: Optional[str] = Query(default=None),
    limit: int = Query(default=200, ge=1, le=1000),
    db: sqlite3.Connection = Depends(get_db),
    viewer: Employee = Depends(require_user),
):
    raw_events = repo.list_audit(db, decision_id=decision_id)
    if limit:
        raw_events = raw_events[:limit]

    # Cache decision visibility lookup to avoid repetitive queries
    vis_cache: dict[str, str] = {}

    result: list[AuditEvent] = []
    for r in raw_events:
        d_id = r["decision_id"]
        if d_id not in vis_cache:
            dec = repo.get_decision(db, d_id)
            vis_cache[d_id] = dec["visibility"] if dec else "Internal"

        ev = AuditEvent(
            decision_id=r["decision_id"],
            event=r["event"],
            actor=r["actor"],
            detail=r["detail"],
        )
        redacted_ev = visibility.restrict_audit_event(ev, vis_cache[d_id], viewer)
        result.append(redacted_ev)

    return result
