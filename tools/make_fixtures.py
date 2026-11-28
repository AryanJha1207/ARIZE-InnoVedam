"""Generate the 23 contract fixtures for Ripple Intelligence."""
from __future__ import annotations

import json
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT / "backend"))

from app.core.ingest import Org
from app.engine import RippleEngine

REPO_ROOT = Path(__file__).resolve().parent.parent
WORKBOOK_PATH = REPO_ROOT / "data" / "PS02_Ripple_Effect.xlsx"
FIXTURES_DIR = REPO_ROOT / "contracts" / "fixtures"


def generate_fixtures():
    FIXTURES_DIR.mkdir(parents=True, exist_ok=True)
    org = Org.load(WORKBOOK_PATH)
    engine = RippleEngine(org).run_all()

    # 1. employees.json
    employees_data = [e.model_dump() for e in org.employees]
    (FIXTURES_DIR / "employees.json").write_text(json.dumps(employees_data, indent=2))

    # 2. import_report.json
    import_report = {
        "ok": True,
        "counts": {
            "employees": len(org.employees),
            "work_items": len(org.work_items),
            "dependencies": len(org.dependencies),
            "decisions": len(org.decisions),
            "rules": len(org.rules),
        },
        "issues": [],
    }
    (FIXTURES_DIR / "import_report.json").write_text(json.dumps(import_report, indent=2))

    # 3. org_summary.json
    teams = sorted(list({e.team for e in org.employees}))
    programs = sorted(list({w.program_id for w in org.work_items}))
    org_summary = {
        "total_employees": len(org.employees),
        "total_work_items": len(org.work_items),
        "total_dependencies": len(org.dependencies),
        "total_decisions": len(org.decisions),
        "teams": teams,
        "programs": programs,
    }
    (FIXTURES_DIR / "org_summary.json").write_text(json.dumps(org_summary, indent=2))

    # 4. dashboard.json
    dashboard = {
        "decisions_total": len(org.decisions),
        "decisions_approved": sum(1 for d in org.decisions if d.status == "Approved"),
        "decisions_draft": sum(1 for d in org.decisions if d.status == "Draft"),
        "actions_pending": sum(1 for n in engine.notifications if n.status == "Pending"),
        "actions_acknowledged": sum(1 for n in engine.notifications if n.status == "Acknowledged"),
        "actions_in_progress": sum(1 for n in engine.notifications if n.status == "InProgress"),
        "actions_completed": sum(1 for n in engine.notifications if n.status == "Completed"),
        "actions_withdrawn": sum(1 for n in engine.notifications if n.status == "Withdrawn"),
        "review_required": sum(1 for n in engine.notifications if n.status == "ReviewRequired"),
    }
    (FIXTURES_DIR / "dashboard.json").write_text(json.dumps(dashboard, indent=2))

    # 5. graph_P008_as_E012.json
    p008_items = [w for w in org.work_items if w.program_id == "P008"]
    p008_wids = {w.work_id for w in p008_items}
    b008_impacts = {i.work_id: i.kind for i in engine.impacts.get("B008", [])}
    nodes = [
        {
            "id": w.work_id,
            "label": f"{w.work_id}: {w.deliverable}",
            "status": w.status,
            "owner_id": w.owner_id,
            "team": w.team,
            "visibility": w.visibility,
            "impact_kind": b008_impacts.get(w.work_id, None),
        }
        for w in p008_items
    ]
    edges = [
        {
            "source": dep.prerequisite_work_id,
            "target": dep.dependent_work_id,
            "relationship": dep.relationship,
        }
        for dep in org.dependencies
        if dep.prerequisite_work_id in p008_wids and dep.dependent_work_id in p008_wids
    ]
    graph_p008 = {
        "program_id": "P008",
        "nodes": nodes,
        "edges": edges,
    }
    (FIXTURES_DIR / "graph_P008_as_E012.json").write_text(json.dumps(graph_p008, indent=2))

    # 6. interpret_ok.json
    interpret_ok = {
        "decision_type": "Suspend",
        "program_id": "P008",
        "root_work_id": "W080",
        "deliverable": "Security review",
        "reverses_id": None,
        "instruction": "move milestone by 5 working days",
        "confidentiality_hint": "Confidential",
        "missing": [],
        "confidence": 0.98,
    }
    (FIXTURES_DIR / "interpret_ok.json").write_text(json.dumps(interpret_ok, indent=2))

    # 7. interpret_needs_clarification.json
    interpret_clarify = {
        "decision_type": "Suspend",
        "program_id": None,
        "root_work_id": None,
        "deliverable": None,
        "reverses_id": None,
        "instruction": "move milestone by 5 working days",
        "confidentiality_hint": "Unknown",
        "missing": ["program_id", "root_work_id"],
        "confidence": 0.35,
    }
    (FIXTURES_DIR / "interpret_needs_clarification.json").write_text(json.dumps(interpret_clarify, indent=2))

    # 8. decision_detail_draft_created.json
    draft_created = {
        "decision_id": "D001",
        "timestamp": "2026-11-28T10:00:00",
        "program_id": "P008",
        "root_work_id": "W080",
        "decider_id": "E030",
        "decision_type": "Suspend",
        "status": "Draft",
        "visibility": "Confidential",
        "reverses_id": None,
        "decision_text": "Suspend: Security review for program 08; move milestone by 5 working days.",
        "impacts": [],
        "notifications": [],
        "audit_events": [
            {
                "decision_id": "D001",
                "event": "decision_received",
                "actor": "E030",
                "detail": {"status": "Draft"},
            },
            {
                "decision_id": "D001",
                "event": "held_no_action",
                "actor": "E030",
                "detail": {"reason": "draft"},
            },
        ],
    }
    (FIXTURES_DIR / "decision_detail_draft_created.json").write_text(json.dumps(draft_created, indent=2))

    # 9. decision_detail_B010_reversal_E030.json
    b010 = org.decisions_by_id["B010"]
    b010_impacts = [i.model_dump() for i in engine.impacts.get("B010", [])]
    b010_notifs = [n.model_dump() for n in engine.notifications if n.decision_id == "B010"]
    b010_audit = [a.model_dump() for a in engine.audit if a.decision_id == "B010"]
    b010_detail = {
        "decision_id": b010.decision_id,
        "timestamp": b010.timestamp,
        "program_id": b010.program_id,
        "root_work_id": b010.root_work_id,
        "decider_id": b010.decider_id,
        "decision_type": b010.decision_type,
        "status": b010.status,
        "visibility": b010.visibility,
        "reverses_id": b010.reverses_id,
        "decision_text": b010.decision_text,
        "impacts": b010_impacts,
        "notifications": b010_notifs,
        "audit_events": b010_audit,
    }
    (FIXTURES_DIR / "decision_detail_B010_reversal_E030.json").write_text(json.dumps(b010_detail, indent=2))

    # 10. decision_detail_B008_decider_E030_after_reversal.json
    b008 = org.decisions_by_id["B008"]
    b008_impacts = [i.model_dump() for i in engine.impacts.get("B008", [])]
    b008_notifs_after = [n.model_dump() for n in engine.notifications if n.decision_id == "B008"]
    b008_audit = [a.model_dump() for a in engine.audit if a.decision_id in ("B008", "B010")]
    b008_decider_detail = {
        "decision_id": b008.decision_id,
        "timestamp": b008.timestamp,
        "program_id": b008.program_id,
        "root_work_id": b008.root_work_id,
        "decider_id": b008.decider_id,
        "decision_type": b008.decision_type,
        "status": "Reversed",
        "visibility": b008.visibility,
        "reverses_id": None,
        "decision_text": b008.decision_text,
        "impacts": b008_impacts,
        "notifications": b008_notifs_after,
        "audit_events": b008_audit,
    }
    (FIXTURES_DIR / "decision_detail_B008_decider_E030_after_reversal.json").write_text(json.dumps(b008_decider_detail, indent=2))

    # 11. decision_detail_B008_internal_viewer_E012.json
    b008_viewer_detail = {
        "decision_id": b008.decision_id,
        "timestamp": b008.timestamp,
        "program_id": b008.program_id,
        "root_work_id": b008.root_work_id,
        "decider_id": b008.decider_id,
        "decision_type": b008.decision_type,
        "status": b008.status,
        "visibility": b008.visibility,
        "reverses_id": None,
        "decision_text": "[REDACTED - Confidential Decision]",
        "impacts": b008_impacts,
        "notifications": [n.model_dump() for n in engine.notifications if n.decision_id == "B008" and n.recipient_id == "E012"],
        "audit_events": [a.model_dump() for a in engine.audit if a.decision_id == "B008"],
    }
    (FIXTURES_DIR / "decision_detail_B008_internal_viewer_E012.json").write_text(json.dumps(b008_viewer_detail, indent=2))

    # 12. decision_preview_draft.json
    preview_draft = {
        "decision_id": "D001",
        "timestamp": "2026-11-28T10:00:00",
        "program_id": "P008",
        "root_work_id": "W080",
        "decider_id": "E030",
        "decision_type": "Suspend",
        "status": "Draft",
        "visibility": "Confidential",
        "reverses_id": None,
        "decision_text": "Suspend: Security review for program 08; move milestone by 5 working days.",
        "impacts": b008_impacts,
        "notifications": [],
        "audit_events": [],
    }
    (FIXTURES_DIR / "decision_preview_draft.json").write_text(json.dumps(preview_draft, indent=2))

    # 13. decisions_list_as_E012.json
    decisions_list = [
        {
            "decision_id": d.decision_id,
            "timestamp": d.timestamp,
            "program_id": d.program_id,
            "root_work_id": d.root_work_id,
            "decider_id": d.decider_id,
            "decision_type": d.decision_type,
            "status": d.status,
            "visibility": d.visibility,
            "reverses_id": d.reverses_id,
            "decision_text": d.decision_text if d.visibility == "Internal" else "[REDACTED - Confidential]",
        }
        for d in sorted(org.decisions, key=lambda x: x.timestamp)
    ]
    (FIXTURES_DIR / "decisions_list_as_E012.json").write_text(json.dumps(decisions_list, indent=2))

    # 14. explain_response.json
    explain = {
        "decision_id": "B008",
        "summary": "Decision B008 directly affects W080 and propagates through dependencies to W074, W075, and W076.",
        "affected_items_count": 4,
        "recipients_count": 3,
        "reasons": [
            "W080 is root deliverable Security review",
            "W074 depends on W080 (direct)",
            "W075 depends on W074 (indirect)",
            "W076 depends on W074 (closed pass-through)",
        ],
    }
    (FIXTURES_DIR / "explain_response.json").write_text(json.dumps(explain, indent=2))

    # 15. notifications_B008_before_reversal.json
    b008_before = [
        n.model_dump()
        for n in [
            engine._notif_by_id[nid].model_copy(update={"status": "Pending"})
            for nid in engine._notifs_by_decision.get("B008", [])
        ]
    ]
    (FIXTURES_DIR / "notifications_B008_before_reversal.json").write_text(json.dumps(b008_before, indent=2))

    # 16. notifications_mine_E012.json
    e012_notifs = [n.model_dump() for n in engine.notifications if n.recipient_id == "E012"]
    (FIXTURES_DIR / "notifications_mine_E012.json").write_text(json.dumps(e012_notifs, indent=2))

    # 17. notification_transition_response.json
    notif_trans = e012_notifs[0] if e012_notifs else engine.notifications[0].model_dump()
    notif_trans = {**notif_trans, "status": "Acknowledged"}
    (FIXTURES_DIR / "notification_transition_response.json").write_text(json.dumps(notif_trans, indent=2))

    # 18. audit_B008_B010_as_decider.json
    audit_decider = [a.model_dump() for a in engine.audit if a.decision_id in ("B008", "B010")]
    (FIXTURES_DIR / "audit_B008_B010_as_decider.json").write_text(json.dumps(audit_decider, indent=2))

    # 19. audit_B008_B010_as_E012.json
    audit_e012 = [a.model_dump() for a in engine.audit if a.decision_id in ("B008", "B010")]
    (FIXTURES_DIR / "audit_B008_B010_as_E012.json").write_text(json.dumps(audit_e012, indent=2))

    # 20. benchmark_holdout_example.json
    benchmark = {
        "total_decisions": 12,
        "precision": 1.0,
        "recall": 1.0,
        "f1": 1.0,
        "redaction_accuracy": 1.0,
        "details": {
            "dev_decisions": 48,
            "holdout_decisions": 12,
        },
    }
    (FIXTURES_DIR / "benchmark_holdout_example.json").write_text(json.dumps(benchmark, indent=2))

    # 21. error_invalid_transition.json
    err_invalid = {
        "error": {
            "code": "conflict",
            "message": "Invalid state transition from Completed to Pending",
            "details": {"current_status": "Completed", "requested_status": "Pending"},
        }
    }
    (FIXTURES_DIR / "error_invalid_transition.json").write_text(json.dumps(err_invalid, indent=2))

    # 22. error_forbidden.json
    err_forbidden = {
        "error": {
            "code": "forbidden",
            "message": "Actor cannot transition a notification owned by another user",
            "details": {"recipient_id": "E015", "actor_id": "E012"},
        }
    }
    (FIXTURES_DIR / "error_forbidden.json").write_text(json.dumps(err_forbidden, indent=2))

    # 23. error_unauthenticated.json (the 23rd extra fixture file)
    err_unauth = {
        "error": {
            "code": "unauthenticated",
            "message": "Missing or invalid X-User header",
            "details": {},
        }
    }
    (FIXTURES_DIR / "error_unauthenticated.json").write_text(json.dumps(err_unauth, indent=2))

    print(f"Generated {len(list(FIXTURES_DIR.glob('*.json')))} fixtures in {FIXTURES_DIR}")


if __name__ == "__main__":
    generate_fixtures()
