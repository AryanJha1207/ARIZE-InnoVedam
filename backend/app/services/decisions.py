"""Decision service: creation, listing, detail, and visibility-aware resolution."""
from __future__ import annotations

import re
import sqlite3
from typing import Any

from app import repo
from app.db import connect, tx
from app.schemas import (
    AuditEvent,
    CreateDecisionRequest,
    Decision,
    DecisionDetail,
    DecisionSummary,
    Employee,
    ImpactItem,
    InterpretResult,
    Notification,
)
from app.services import orgcache, review as review_svc, visibility
from app.services.errors import ApiError


def get_decision_detail(decision_id: str, viewer_id: str) -> DecisionDetail:
    """Frozen signature required by B3: opens connection, builds, and closes."""
    conn = connect()
    try:
        viewer = repo.get_employee(conn, viewer_id)
        if viewer is None:
            raise ApiError(401, "unauthenticated", f"Unknown viewer {viewer_id}")
        return get_decision_detail_conn(conn, decision_id, viewer)
    finally:
        conn.close()


def get_decision_detail_conn(conn: sqlite3.Connection, decision_id: str, viewer: Employee) -> DecisionDetail:
    row = repo.get_decision(conn, decision_id)
    if row is None:
        raise ApiError(404, "not_found", f"Decision {decision_id} not found")
    return build_detail(conn, row, viewer)


def build_detail(conn: sqlite3.Connection, row: dict[str, Any], viewer: Employee) -> DecisionDetail:
    decision_id = row["decision_id"]
    org = orgcache.get_org(conn)

    # 1. Stored impacts
    impacts = repo.load_impact(conn, decision_id)

    # 2. Stored notifications
    notifs_raw = repo.list_notifications(conn, decision_id=decision_id)
    notifications = [
        Notification(
            notification_id=n["notification_id"],
            idempotency_key=n["idempotency_key"],
            decision_id=n["decision_id"],
            recipient_id=n["recipient_id"],
            kind=n["kind"],
            work_ids=n["work_ids"],
            redacted=bool(n.get("content", {}).get("redacted", False)),
            content=n["content"],
            status=n["status"],
            supersedes_id=n.get("supersedes_id"),
        )
        for n in notifs_raw
    ]

    # 3. Filter notifications through visibility rules
    visible_notifs = visibility.visible_notifications(
        notifications,
        type("DummyDecision", (), {"decider_id": row["decider_id"], "visibility": row["visibility"]}),
        viewer,
        org,
    )

    # 4. Audit events
    audit_raw = repo.list_audit(conn, decision_id=decision_id)
    audit_events = [
        visibility.restrict_audit_event(
            AuditEvent(
                decision_id=a["decision_id"],
                event=a["event"],
                actor=a["actor"],
                detail=a["detail"],
            ),
            row["visibility"],
            viewer,
        )
        for a in audit_raw
    ]

    # 5. Distinct action recipients
    recipients = []
    seen = set()
    for n in notifs_raw:
        if n["kind"] == "action" and n["recipient_id"] not in seen:
            seen.add(n["recipient_id"])
            recipients.append(n["recipient_id"])

    # 6. Reversal links
    reverses = row.get("reverses_id")
    reversed_by_row = conn.execute(
        "SELECT decision_id FROM decisions WHERE reverses_id = ? LIMIT 1", (decision_id,)
    ).fetchone()
    reversed_by = reversed_by_row["decision_id"] if reversed_by_row else None

    # 7. Note for drafts
    note = None
    if row.get("status") == "Draft" and row.get("processed", 0) == 0:
        note = "Draft: no impact analysis or notifications were created."

    # 8. Review items (visible to decider/manager only)
    review_items = review_svc.build_review_items(conn, decision_id, viewer, org, row)

    detail = DecisionDetail(
        decision_id=decision_id,
        timestamp=row["timestamp"],
        program_id=row["program_id"],
        root_work_id=row["root_work_id"],
        decider_id=row["decider_id"],
        decision_type=row["decision_type"],
        status=row["status"],
        visibility=row["visibility"],
        reverses_id=row.get("reverses_id"),
        decision_text=row["decision_text"],
        impacts=impacts,
        notifications=visible_notifs,
        audit_events=audit_events,
        note=note,
        recipients=recipients,
        reverses=reverses,
        reversed_by=reversed_by,
        excluded=[],
        review_items=review_items,
    )

    return visibility.restrict_detail(detail, viewer, org)


def list_decisions(
    conn: sqlite3.Connection,
    viewer: Employee,
    status: str | None = None,
    program_id: str | None = None,
) -> list[DecisionSummary]:
    rows = repo.list_decisions(conn, status=status, program_id=program_id)
    summaries = []
    for r in rows:
        summary = DecisionSummary(
            decision_id=r["decision_id"],
            timestamp=r["timestamp"],
            program_id=r["program_id"],
            root_work_id=r["root_work_id"],
            decider_id=r["decider_id"],
            decision_type=r["decision_type"],
            status=r["status"],
            visibility=r["visibility"],
            reverses_id=r.get("reverses_id"),
            decision_text=r["decision_text"],
        )
        summaries.append(visibility.restrict_summary(summary, viewer))
    return summaries


def _interpret_fallback(text: str, org: Any) -> InterpretResult:
    """Deterministic regex parser fallback if B3's interpret service is not present."""
    pattern = r"^(?P<type>[A-Za-z ]+):\s*(?P<deliverable>.+?)\s+for\s+program\s+(?P<n>\d+);\s*(?P<instruction>.+)\.?$"
    m = re.match(pattern, text.strip(), re.IGNORECASE)
    if m:
        d_type = m.group("type").strip()
        deliverable = m.group("deliverable").strip()
        n = int(m.group("n"))
        program_id = f"P{n:03d}"
        instruction = m.group("instruction").strip()

        # Find matching root_work_id in program
        root_work_id = None
        for w in org.work_items:
            if w.program_id == program_id and w.deliverable.lower() == deliverable.lower():
                root_work_id = w.work_id
                break

        return InterpretResult(
            decision_type=d_type,
            program_id=program_id,
            root_work_id=root_work_id,
            deliverable=deliverable,
            instruction=instruction,
            confidentiality_hint="Confidential" if "security" in text.lower() or "budget" in text.lower() else "Internal",
            missing=[] if root_work_id else ["root_work_id"],
            confidence=0.95 if root_work_id else 0.5,
        )

    return InterpretResult(
        decision_type="Other",
        missing=["program_id", "root_work_id", "decision_type"],
        confidence=0.2,
    )


def create_decision(
    conn: sqlite3.Connection,
    viewer: Employee,
    req: CreateDecisionRequest,
) -> DecisionDetail:
    """Create a new decision in Draft status without running impact analysis."""
    org = orgcache.get_org(conn)

    # 1. Interpret text (use B3 service if available, else fallback)
    try:
        from app.interpret.service import interpret_text
        interp = interpret_text(req.text, org, req.visibility)
    except Exception:
        interp = _interpret_fallback(req.text, org)

    # 2. Merge structured overrides
    program_id = req.program_id or interp.program_id
    root_work_id = req.root_work_id or interp.root_work_id
    decision_type = req.decision_type or interp.decision_type
    reverses_id = req.reverses_id or interp.reverses_id

    if not (program_id and root_work_id and decision_type):
        questions = ["Which program and deliverable does this decision concern?"]
        raise ApiError(
            422,
            "needs_clarification",
            "Decision requires clarification",
            {"questions": questions, "interpretation": interp.model_dump()},
        )

    # 3. Validate root work item and reverses_id
    root_work = org.work_items_by_id.get(root_work_id)
    if not root_work or root_work.program_id != program_id:
        raise ApiError(
            422,
            "validation_error",
            f"Root {root_work_id} not found in program {program_id}",
        )

    visibility_val: str
    if reverses_id:
        target = repo.get_decision(conn, reverses_id)
        if not target:
            raise ApiError(422, "validation_error", f"Reversed decision {reverses_id} not found")
        visibility_val = target["visibility"]
    else:
        visibility_val = req.visibility or interp.confidentiality_hint or "Internal"
        if visibility_val not in ("Internal", "Confidential"):
            visibility_val = "Internal"

    # 4. Insert Draft in transaction
    with tx(conn):
        decision_id = repo.next_id(conn, "decision", "D{:03d}")
        ts = repo.now_iso()

        repo.insert_decision(
            conn=conn,
            decision_id=decision_id,
            timestamp=ts,
            program_id=program_id,
            root_work_id=root_work_id,
            decider_id=viewer.employee_id,
            decision_type=decision_type,
            status="Draft",
            visibility=visibility_val,
            decision_text=req.text,
            reverses_id=reverses_id,
            processed=0,
            source="ui",
            imported_status="Draft",
            created_at=ts,
        )

        repo.append_audit(
            conn,
            decision_id,
            "decision_received",
            viewer.employee_id,
            {"source": "ui", "status": "Draft"},
        )
        repo.append_audit(
            conn,
            decision_id,
            "interpretation_validated",
            viewer.employee_id,
            {"source": "ui", "confidence": interp.confidence},
        )

    return get_decision_detail_conn(conn, decision_id, viewer)
