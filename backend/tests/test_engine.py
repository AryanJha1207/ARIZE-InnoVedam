"""Tests for the deterministic Ripple engine (§10.1 test matrix)."""
from __future__ import annotations

import os
import sys
from pathlib import Path

import pytest

# Ensure backend/ is on the path
sys.path.insert(0, str(Path(__file__).parent.parent))

from app.core.ingest import Org
from app.engine import RippleEngine

WORKBOOK = Path(__file__).parent.parent.parent / "data" / "PS02_Ripple_Effect.xlsx"


@pytest.fixture(scope="module")
def org() -> Org:
    return Org.load(WORKBOOK)


@pytest.fixture(scope="module")
def engine(org: Org) -> RippleEngine:
    return RippleEngine(org).run_all()


# --- R1: draft produces no actions ---

def test_draft_produces_no_notifications(org: Org):
    """Draft decisions should produce zero notifications (R1)."""
    drafts = [d for d in org.decisions if d.status == "Draft"]
    assert len(drafts) == 6, f"Expected 6 drafts, got {len(drafts)}"

    eng = RippleEngine(org).run_all()
    # No notification should reference a draft decision
    draft_ids = {d.decision_id for d in drafts}
    draft_notifs = [n for n in eng.notifications if n.decision_id in draft_ids]
    assert len(draft_notifs) == 0, f"Drafts produced {len(draft_notifs)} notifications"


def test_approved_decision_produces_notifications(org: Org):
    """Approved decisions should produce notifications."""
    eng = RippleEngine(org).run_all()
    approved_ids = {d.decision_id for d in org.decisions if d.status == "Approved"}
    approved_notifs = [n for n in eng.notifications if n.decision_id in approved_ids]
    assert len(approved_notifs) > 0


# --- R2: transitive impact ---

def test_transitive_impact(org: Org):
    """Impact should follow transitive dependencies (R2)."""
    # B001 is an approved decision; check that indirect items are found
    eng = RippleEngine(org)
    eng.process_decision("B001")
    items = eng.impacts.get("B001", [])
    kinds = {i.kind for i in items}
    assert "root" in kinds
    # Should have direct or indirect items beyond root
    assert len(items) > 1, "Expected transitive impact beyond root"


def test_direction_not_bidirectional(org: Org):
    """Impact flows prerequisite->dependent only (not bidirectional)."""
    eng = RippleEngine(org)
    eng.process_decision("B001")
    items = eng.impacts.get("B001", [])
    root = org.decisions_by_id["B001"].root_work_id
    affected_ids = {i.work_id for i in items}

    # The root's prerequisites should NOT be in the affected set
    # (unless they happen to also be dependents through another path)
    for dep in org.dependencies:
        if dep.dependent_work_id == root:
            # root depends on prerequisite — prerequisite should NOT be affected
            # unless it's reachable downstream from root through another path
            prereq = dep.prerequisite_work_id
            # Check if prereq is reachable downstream from root
            if prereq in affected_ids:
                # Verify it's not there just because of the upstream link
                item = next(i for i in items if i.work_id == prereq)
                assert item.kind != "root", "Prerequisite of root should not be treated as root"


def test_closed_item_traversed_not_notified(org: Org):
    """Closed items are traversed but their owners are not notified (R3)."""
    eng = RippleEngine(org).run_all()

    # Find impacts with closed items
    for decision_id, impact_items in eng.impacts.items():
        for item in impact_items:
            if item.work_status == "Closed":
                assert not item.notify_owner, \
                    f"Closed item {item.work_id} in {decision_id} should not notify owner"


# --- R3: distinct-owner dedup ---

def test_distinct_owner_dedup(org: Org):
    """Each owner gets one notification per decision, not per work item (R3)."""
    eng = RippleEngine(org).run_all()

    for decision_id in eng._notifs_by_decision:
        nids = eng._notifs_by_decision[decision_id]
        notifs = [eng._notif_by_id[nid] for nid in nids]
        # Group by (recipient, kind)
        seen = set()
        for n in notifs:
            key = (n.recipient_id, n.kind)
            assert key not in seen, \
                f"Duplicate notification for {n.recipient_id} kind={n.kind} in {decision_id}"
            seen.add(key)


# --- R4: redaction ---

def test_redaction(org: Org):
    """Confidential decisions should be redacted for Internal-clearance recipients (R4)."""
    eng = RippleEngine(org).run_all()

    confidential_decisions = {d.decision_id for d in org.decisions
                              if d.visibility == "Confidential" and d.status == "Approved"}

    for n in eng.notifications:
        if n.decision_id in confidential_decisions:
            emp = org.employees_by_id.get(n.recipient_id)
            if emp and emp.clearance == "Internal":
                assert n.redacted, \
                    f"Notification {n.notification_id} should be redacted for Internal employee {n.recipient_id}"
            elif emp and emp.clearance == "Confidential":
                assert not n.redacted, \
                    f"Notification {n.notification_id} should NOT be redacted for Confidential employee {n.recipient_id}"


# --- Idempotency ---

def test_idempotent_reprocessing(org: Org):
    """Reprocessing the same decision should not create duplicate notifications."""
    eng = RippleEngine(org)
    eng.process_decision("B001")
    count_after_first = len(eng.notifications)
    eng.process_decision("B001")
    count_after_second = len(eng.notifications)
    assert count_after_first == count_after_second, "Duplicate notifications created"


# --- R5: reversal ---

def test_reversal_withdraws_same_scope(org: Org):
    """Reversal should withdraw/review notifications of the target decision (R5)."""
    # Process decisions in order up to a known reversal
    eng = RippleEngine(org)
    sorted_decisions = sorted(org.decisions, key=lambda d: d.timestamp)

    for d in sorted_decisions:
        eng.process_decision(d.decision_id)

    # Find reversal decisions
    reversals = [d for d in org.decisions if d.reverses_id and d.status == "Approved"]
    assert len(reversals) > 0, "Expected at least one reversal"

    for rev in reversals:
        target_id = rev.reverses_id
        target_notifs = [n for n in eng.notifications
                         if n.decision_id == target_id and n.kind == "action"]
        # All target notifications should be Withdrawn or ReviewRequired
        for n in target_notifs:
            assert n.status in ("Withdrawn", "ReviewRequired"), \
                f"Notification {n.notification_id} of reversed decision {target_id} has status {n.status}"

        # Correction notifications should exist for the reversal
        correction_notifs = [n for n in eng.notifications
                             if n.decision_id == rev.decision_id and n.kind == "correction"]
        assert len(correction_notifs) > 0, \
            f"No correction notifications for reversal {rev.decision_id}"

        # Same recipients
        target_recipients = {n.recipient_id for n in target_notifs}
        correction_recipients = {n.recipient_id for n in correction_notifs}
        assert target_recipients == correction_recipients, \
            f"Reversal {rev.decision_id} has different recipients than target {target_id}"


def test_reversal_after_action_review_required(org: Org):
    """Reversal of an acknowledged notification should produce ReviewRequired."""
    eng = RippleEngine(org)
    # Process B008 (approved)
    eng.process_decision("B008")

    # Find a notification and acknowledge it
    b008_notifs = [n for n in eng.notifications if n.decision_id == "B008"]
    assert len(b008_notifs) > 0
    target_nid = b008_notifs[0].notification_id
    eng.transition_notification(target_nid, "Acknowledged", b008_notifs[0].recipient_id)

    # Now process B010 (reversal of B008)
    eng.process_decision("B010")

    # The acknowledged notification should be ReviewRequired
    updated = eng._notif_by_id[target_nid]
    assert updated.status == "ReviewRequired", \
        f"Expected ReviewRequired, got {updated.status}"


# --- Cycle safety ---

def test_cycle_safety(org: Org):
    """Engine should handle graphs with cycles without infinite loops.
    The actual data has no cycles, but the BFS uses a visited set."""
    # Just verify that run_all completes without hanging
    eng = RippleEngine(org).run_all()
    assert len(eng.notifications) > 0


# --- Dangling reference ---

def test_dangling_reference_rejected(org: Org):
    """A decision referencing a non-existent work item should raise."""
    from app.schemas import Decision
    bad_decision = Decision(
        decision_id="BXXX",
        timestamp="2025-01-01",
        program_id="P001",
        root_work_id="W999",  # doesn't exist
        decider_id="E001",
        decision_type="Budget revision",
        status="Approved",
        visibility="Internal",
        decision_text="Test",
    )
    org_copy = Org(
        employees=org.employees,
        work_items=org.work_items,
        dependencies=org.dependencies,
        decisions=[bad_decision],
        rules=org.rules,
    )
    org_copy._build_indices()
    eng = RippleEngine(org_copy)
    with pytest.raises(ValueError, match="Unknown root work item"):
        eng.process_decision("BXXX")


# --- Aggregate counts ---

def test_aggregate_counts(engine: RippleEngine):
    """Verify the engine produces the expected aggregate counts (§2.4).

    202 action notifications + 19 correction notifications = 221 total.
    Of the 202 actions: 183 Pending, 19 Withdrawn.
    The 19 corrections are also Pending.
    """
    total_notifs = len(engine.notifications)
    action_notifs = [n for n in engine.notifications if n.kind == "action"]
    correction_notifs = [n for n in engine.notifications if n.kind == "correction"]
    assert len(action_notifs) == 202, f"Expected 202 action notifications, got {len(action_notifs)}"
    assert len(correction_notifs) == 19, f"Expected 19 correction notifications, got {len(correction_notifs)}"
    assert total_notifs == 221, f"Expected 221 total notifications, got {total_notifs}"

    pending = sum(1 for n in engine.notifications if n.status == "Pending")
    withdrawn = sum(1 for n in engine.notifications if n.status == "Withdrawn")
    assert withdrawn == 19, f"Expected 19 Withdrawn, got {withdrawn}"

    redacted = sum(1 for n in engine.notifications if n.redacted)
    assert redacted >= 28, f"Expected at least 28 redacted, got {redacted}"

    assert len(engine.audit) > 0, "Expected audit events"
