"""Test helper utilities for B2 testing.

Provides engine_baseline() which runs B1's reference RippleEngine and
returns baseline numbers, per-decision details, and audit counters.
"""
from __future__ import annotations

from collections import Counter
from pathlib import Path
from typing import Any

from app.core.ingest import Org
from app.engine import RippleEngine

WORKBOOK = Path(__file__).resolve().parents[2] / "data" / "PS02_Ripple_Effect.xlsx"


def engine_baseline(workbook_path: Path | None = None) -> dict[str, Any]:
    """Run reference RippleEngine over all decisions and compute baseline metrics."""
    org = Org.load(workbook_path or WORKBOOK)
    eng = RippleEngine(org).run_all()

    # Per-decision details
    per_decision: dict[str, dict[str, Any]] = {}
    for d in org.decisions:
        did = d.decision_id
        items = [i.work_id for i in eng.impacts.get(did, [])]
        notifs = [n for n in eng.notifications if n.decision_id == did]
        recipients = [n.recipient_id for n in notifs]
        redacted_flags = {n.recipient_id: n.redacted for n in notifs}
        statuses = {n.recipient_id: n.status for n in notifs}

        per_decision[did] = {
            "status": d.status,
            "decision_type": d.decision_type,
            "visibility": d.visibility,
            "reverses_id": d.reverses_id,
            "items": set(items),
            "recipients": set(recipients),
            "recipient_list": recipients,
            "redacted_flags": redacted_flags,
            "statuses": statuses,
            "notifications": notifs,
        }

    # Summary counts
    actions = [n for n in eng.notifications if n.kind == "action"]
    corrections = [n for n in eng.notifications if n.kind == "correction"]
    actions_pending = [n for n in actions if n.status == "Pending"]
    actions_withdrawn = [n for n in actions if n.status == "Withdrawn"]
    actions_redacted = [n for n in actions if n.redacted]
    corrections_redacted = [n for n in corrections if n.redacted]

    audit_counter = Counter(a.event for a in eng.audit)

    return {
        "org": org,
        "engine": eng,
        "per_decision": per_decision,
        "total_decisions": len(org.decisions),
        "approved_decisions": len([d for d in org.decisions if d.status == "Approved"]),
        "draft_decisions": len([d for d in org.decisions if d.status == "Draft"]),
        "total_actions": len(actions),
        "actions_pending": len(actions_pending),
        "actions_withdrawn": len(actions_withdrawn),
        "actions_redacted": len(actions_redacted),
        "total_corrections": len(corrections),
        "corrections_redacted": len(corrections_redacted),
        "total_redacted": len([n for n in eng.notifications if n.redacted]),
        "audit_total": len(eng.audit),
        "audit_counter": audit_counter,
    }
