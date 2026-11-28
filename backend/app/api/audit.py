"""Audit logs router: list audit events with clearance-based redaction."""
from __future__ import annotations

import sqlite3
from typing import Optional

from fastapi import APIRouter, Depends, Query

from app import repo
from app.db import get_db
from app.schemas import AuditEvent, Employee
from app.services import orgcache, visibility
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
    org = orgcache.get_org(db)

    result: list[AuditEvent] = []
    for r in raw_events:
        d_id = r["decision_id"]
        if d_id not in vis_cache:
            dec = repo.get_decision(db, d_id)
            vis_cache[d_id] = (dec["visibility"], dec.get("root_work_id")) if dec else ("Unknown", None)

        ev = AuditEvent(
            decision_id=r["decision_id"],
            event=r["event"],
            actor=r["actor"],
            detail=r["detail"],
        )
        decision_visibility, root_work_id = vis_cache[d_id]
        redacted_ev = visibility.restrict_audit_event(ev, decision_visibility, viewer, org, root_work_id)
        result.append(redacted_ev)

    return result
