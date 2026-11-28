from __future__ import annotations

import hashlib

from app.core import Org
from app.core.engine import RippleEngine


def make_engine() -> tuple[RippleEngine, dict, dict, dict]:
    employees = {
        "E1": {"employee_id": "E1", "clearance": "Internal"},
        "E2": {"employee_id": "E2", "clearance": "Internal"},
    }
    work = {
        "W1": {"work_id": "W1", "program_id": "P1", "deliverable": "Build 1", "owner_id": "E1", "status": "Open", "due_date": "2026-12-01", "visibility": "Internal"},
        "W2": {"work_id": "W2", "program_id": "P1", "deliverable": "Build 2", "owner_id": "E2", "status": "Open", "due_date": "2026-12-02", "visibility": "Internal"},
    }
    org = Org(employees, work, {"W1": ["W2"], "W2": []}, [])
    draft = {"decision_id": "D1", "timestamp": "2026-12-01", "program_id": "P1", "root_work_id": "W1", "decider_id": "E1", "decision_type": "Suspend", "status": "Draft", "visibility": "Internal", "reverses_id": None, "decision_text": "Draft text"}
    approved = {**draft, "status": "Approved", "decision_text": "Approved text"}
    reversal = {**approved, "decision_id": "D2", "root_work_id": "W1", "reverses_id": "D1", "decision_text": "Correction"}
    return RippleEngine(org), draft, approved, reversal


def test_draft_is_held_and_later_approval_processes_the_same_decision():
    engine, draft, approved, _ = make_engine()
    assert engine.process(draft) == []
    assert not engine.notifications
    assert [event["event"] for event in engine.audit] == ["decision_received", "held_no_action"]
    assert engine.process(approved)
    assert {n["recipient_id"] for n in engine.notifications.values()} == {"E1", "E2"}


def test_same_root_decisions_are_independent_and_idempotent():
    engine, _, approved, _ = make_engine()
    engine.process(approved)
    first_count = len(engine.notifications)
    second = {**approved, "decision_id": "D3"}
    engine.process(second)
    assert len(engine.notifications) == first_count * 2
    event_count = len(engine.audit)
    assert engine.process(second) == []
    assert len(engine.audit) == event_count


def test_reversal_reuses_scope_and_repeat_is_idempotent():
    engine, _, approved, reversal = make_engine()
    engine.process(approved)
    corrections = engine.process(reversal)
    assert {n["recipient_id"] for n in corrections} == {"E1", "E2"}
    originals = [n for n in engine.notifications.values() if n["decision_id"] == "D1"]
    assert all(n["status"] == "Withdrawn" for n in originals)
    assert engine.decisions["D1"]["state"] == "Reversed"
    event_count = len(engine.audit)
    assert engine.process(reversal) == []
    assert len(engine.audit) == event_count


def test_unknown_draft_and_reversal_targets_go_to_review_without_corrections():
    engine, draft, _, reversal = make_engine()
    engine.process(draft)
    unknown = {**reversal, "decision_id": "D2", "reverses_id": "missing"}
    assert engine.process(unknown) == []
    assert engine.audit[-1]["event"] == "reversal_needs_review"
    draft_target = {**reversal, "decision_id": "D3", "reverses_id": "D1"}
    assert engine.process(draft_target) == []
    assert engine.audit[-1]["event"] == "reversal_needs_review"


def test_reversal_of_reversal_is_reviewed():
    engine, _, approved, reversal = make_engine()
    engine.process(approved)
    engine.process(reversal)
    second_reversal = {**reversal, "decision_id": "D3", "reverses_id": "D2"}
    assert engine.process(second_reversal) == []
    assert engine.audit[-1]["event"] == "reversal_needs_review"


def test_run_all_processes_sequentially_by_timestamp_with_stable_ties():
    engine, _, approved, reversal = make_engine()
    engine.org.decisions = [
        {**reversal, "timestamp": "2026-12-02 10:00:00"},
        {**approved, "timestamp": "2026-12-01 10:00:00"},
    ]
    engine.run_all()
    assert engine.decisions["D1"]["state"] == "Reversed"
    assert {n["decision_id"] for n in engine.notifications.values() if n["kind"] == "correction"} == {"D2"}


def test_selected_sequence_is_ordered_and_run_all_remains_idempotent():
    engine, _, approved, reversal = make_engine()
    selected = [
        {**reversal, "timestamp": "2026-12-02 10:00:00"},
        {**approved, "timestamp": "2026-12-01 10:00:00"},
    ]
    assert engine.run_decisions(selected) is engine
    audit_count = len(engine.audit)
    notification_count = len(engine.notifications)
    assert engine.run_decisions(selected) is engine
    assert len(engine.audit) == audit_count
    assert len(engine.notifications) == notification_count


def test_notification_identity_and_contract_fields_are_stable():
    engine, _, approved, _ = make_engine()
    created = engine.process(approved)
    expected_id = hashlib.sha256(b"D1|E1|action").hexdigest()
    notification = next(item for item in created if item["recipient_id"] == "E1")
    assert notification["notification_id"] == expected_id
    assert set(notification) == {
        "notification_id", "decision_id", "recipient_id", "kind", "work_ids", "status",
        "supersedes_id", "content", "history", "created_at", "updated_at",
    }


def test_reversal_after_acknowledgement_or_completion_preserves_history():
    for previous_status in ("Acknowledged", "Completed"):
        engine, _, approved, reversal = make_engine()
        engine.process(approved)
        original = next(item for item in engine.notifications.values() if item["recipient_id"] == "E1")
        original["status"] = previous_status
        original["history"] = ["Pending", previous_status]
        correction = engine.process(reversal)
        assert original["status"] == "ReviewRequired"
        assert original["history"] == ["Pending", previous_status, "ReviewRequired"]
        assert len(correction) == 2


def test_audit_events_are_ordered_and_exclude_decision_text_and_impact_paths():
    engine, _, approved, _ = make_engine()
    engine.process(approved)
    events = [item["event"] for item in engine.audit]
    assert events[:3] == ["decision_received", "approved", "impact_computed"]
    assert len(events) == 5
    assert events.count("notification_created") == 2
    serialized = str(engine.audit)
    assert approved["decision_text"] not in serialized
    assert "W1 -> W2" not in serialized


def test_fresh_engines_produce_identical_notifications_and_audit():
    first, _, approved, _ = make_engine()
    second, _, _, _ = make_engine()
    first.process(approved)
    second.process(approved)
    assert first.notifications == second.notifications
    assert first.audit == second.audit
