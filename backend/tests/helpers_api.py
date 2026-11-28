"""B1 semantic baseline helpers for B2 persistence/API regression tests."""
from __future__ import annotations

from collections import Counter
from pathlib import Path
from typing import Any

from app.core import Org
from app.core.engine import RippleEngine

WORKBOOK = Path(__file__).resolve().parents[2] / "data" / "PS02_Ripple_Effect.xlsx"


def engine_baseline(workbook_path: Path | None = None) -> dict[str, Any]:
    """Run B1's independent in-memory engine and summarize contract-level outcomes."""
    org = Org.load(workbook_path or WORKBOOK)
    eng = RippleEngine(org).run_all()

    per_decision: dict[str, dict[str, Any]] = {}
    for decision in org.decisions:
        did = decision["decision_id"]
        record = eng.decisions.get(did, {})
        items = [item["work_id"] for item in record.get("impact", [])]
        if decision.get("reverses_id"):
            original = eng.decisions.get(decision["reverses_id"], {})
            items = [item["work_id"] for item in original.get("impact", [])]
        notifs = [n for n in eng.notifications.values() if n["decision_id"] == did]
        recipients = [n["recipient_id"] for n in notifs]
        redacted_flags = {n["recipient_id"]: n["content"].get("redacted", False) for n in notifs}
        statuses = {n["recipient_id"]: n["status"] for n in notifs}
        per_decision[did] = {
            "status": decision["status"],
            "decision_type": decision["decision_type"],
            "visibility": decision["visibility"],
            "reverses_id": decision.get("reverses_id"),
            "items": set(items),
            "recipients": set(recipients),
            "recipient_list": recipients,
            "redacted_flags": redacted_flags,
            "statuses": statuses,
            "notifications": notifs,
        }

    actions = [n for n in eng.notifications.values() if n["kind"] == "action"]
    corrections = [n for n in eng.notifications.values() if n["kind"] == "correction"]
    actions_pending = [n for n in actions if n["status"] == "Pending"]
    actions_withdrawn = [n for n in actions if n["status"] == "Withdrawn"]
    actions_redacted = [n for n in actions if n["content"].get("redacted", False)]
    corrections_redacted = [n for n in corrections if n["content"].get("redacted", False)]
    audit_counter = Counter(event["event"] for event in eng.audit)

    return {
        "org": org,
        "engine": eng,
        "per_decision": per_decision,
        "total_decisions": len(org.decisions),
        "approved_decisions": sum(d["status"] == "Approved" for d in org.decisions),
        "draft_decisions": sum(d["status"] == "Draft" for d in org.decisions),
        "total_actions": len(actions),
        "actions_pending": len(actions_pending),
        "actions_withdrawn": len(actions_withdrawn),
        "actions_redacted": len(actions_redacted),
        "total_corrections": len(corrections),
        "corrections_redacted": len(corrections_redacted),
        "total_redacted": sum(n["content"].get("redacted", False) for n in eng.notifications.values()),
        "audit_total": len(eng.audit),
        "audit_counter": audit_counter,
    }
