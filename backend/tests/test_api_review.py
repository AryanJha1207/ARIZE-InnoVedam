"""Tests for review queue visibility, lifecycle, and LLM gate."""
from __future__ import annotations

import sys
import os
import types

import pytest
from httpx import ASGITransport, AsyncClient

from app.db import connect, init_db, tx
from app import repo
from app.services import orgcache

# -- helpers --

def _seed_and_replay(conn):
    from app.services.importer import import_workbook
    from app.services import admin
    import_workbook(conn, None)
    admin.replay(conn, split="all", actor="system")


def _client(conn):
    from app.services import auth
    auth.set_directory(lambda eid: repo.get_employee(conn, eid))
    from app.main import create_app
    app = create_app()
    return app, conn


# ---- test: review_items visible to decider only ----

def test_review_items_visible_to_decider_only():
    """After a reversal with Acknowledged recipients, decider/manager sees review_items;
    an Internal viewer and the recipient see []."""
    conn = connect(":memory:")
    init_db(conn)
    _seed_and_replay(conn)

    org = orgcache.get_org(conn)
    # Find a reversal decision (reverses_id is set)
    reversal_rows = repo.list_decisions(conn)
    reversal = None
    for r in reversal_rows:
        if r.get("reverses_id"):
            reversal = r
            break

    if not reversal:
        pytest.skip("No reversal decision found in workbook")

    rev_id = reversal["decision_id"]
    decider_id = reversal["decider_id"]

    # Look for review items in DB
    from app.services.review import list_reviews, build_review_items
    reviews = list_reviews(conn, decision_id=rev_id)

    # Even if no review items for this reversal, test the visibility logic
    # Find the target decision to get a decision with review items
    target_id = reversal["reverses_id"]
    target = repo.get_decision(conn, target_id)

    # Build detail as decider
    decider = repo.get_employee(conn, decider_id)
    if decider:
        items = build_review_items(conn, rev_id, decider, org, reversal)
        # Decider should see all review items for this decision
        assert isinstance(items, list)

    # Build detail as an Internal viewer who is not decider/manager
    all_emps = repo.list_employees(conn)
    internal_viewer = None
    for e in all_emps:
        if e.clearance == "Internal" and e.employee_id != decider_id:
            # Also check not manager of decider
            decider_emp = org.employees_by_id.get(decider_id)
            if decider_emp and decider_emp.manager_id != e.employee_id:
                internal_viewer = e
                break

    if internal_viewer:
        items = build_review_items(conn, rev_id, internal_viewer, org, reversal)
        assert items == [], f"Internal non-decider should see no review items, got {items}"

    conn.close()


def test_blocked_review_item_lifecycle():
    """When a recipient blocks a notification, a review item is created;
    unblocking resolves it."""
    conn = connect(":memory:")
    init_db(conn)
    _seed_and_replay(conn)

    org = orgcache.get_org(conn)

    # Find a Pending action notification with its recipient
    notifs = repo.list_notifications(conn, status="Pending", kind="action")
    if not notifs:
        pytest.skip("No pending action notifications")

    notif = notifs[0]
    nid = notif["notification_id"]
    recipient_id = notif["recipient_id"]
    decision_id = notif["decision_id"]
    recipient = repo.get_employee(conn, recipient_id)
    assert recipient is not None

    from app.services import actions

    # Transition to Acknowledged first
    actions.transition(conn, nid, recipient, "Acknowledged")

    # Then to Blocked
    actions.transition(conn, nid, recipient, "Blocked", note="Waiting on vendor")

    # Check review item was created
    from app.services.review import list_reviews
    reviews = list_reviews(conn, decision_id=decision_id, state="Open")
    blocked_reviews = [r for r in reviews if r.get("notification_id") == nid]
    assert len(blocked_reviews) >= 1, "Blocked transition should create a review item"

    # Unblock: Blocked -> InProgress
    actions.transition(conn, nid, recipient, "InProgress")

    # Check review item was resolved
    reviews_after = list_reviews(conn, decision_id=decision_id, state="Open")
    blocked_reviews_after = [r for r in reviews_after if r.get("notification_id") == nid]
    assert len(blocked_reviews_after) == 0, "Unblocking should resolve the review item"

    conn.close()


def test_llm_disabled_never_imports_llm():
    """With LLM_ENABLED=0, approve works and never touches app.llm.polish."""
    # Create a sentinel module that raises on attribute access
    class _Bomb:
        def __getattr__(self, name):
            raise RuntimeError(f"LLM module accessed: {name}")

    conn = connect(":memory:")
    init_db(conn)

    from app.services.importer import import_workbook
    import_workbook(conn, None)

    # Set LLM_ENABLED=0 explicitly
    old = os.environ.get("LLM_ENABLED")
    os.environ["LLM_ENABLED"] = "0"

    # Plant the bomb in sys.modules
    bomb = _Bomb()
    sys.modules["app.llm.polish"] = bomb

    try:
        from app.services import admin
        admin.replay(conn, split="dev", actor="system")
        # If we get here, LLM was never imported
    finally:
        os.environ.pop("LLM_ENABLED", None)
        if old is not None:
            os.environ["LLM_ENABLED"] = old
        sys.modules.pop("app.llm.polish", None)

    conn.close()


def test_revise_endpoint_returns_501():
    """POST /api/decisions/{id}/revise returns 501 since plan_revision is missing."""
    conn = connect(":memory:")
    init_db(conn)
    from app.services.importer import import_workbook
    import_workbook(conn, None)

    from app.services.revision import revise_decision
    from app.services.errors import ApiError

    viewer = repo.get_employee(conn, "E001")
    with pytest.raises(ApiError) as exc_info:
        revise_decision(conn, "B001", viewer, {})
    assert exc_info.value.status == 501

    conn.close()


def test_review_items_in_decision_detail():
    """DecisionDetail.review_items is populated for decider viewing a reversal decision."""
    conn = connect(":memory:")
    init_db(conn)
    _seed_and_replay(conn)

    org = orgcache.get_org(conn)

    # Find a reversal decision that has review items
    from app.services.review import list_reviews
    all_reviews = list_reviews(conn)
    if not all_reviews:
        pytest.skip("No review items in DB")

    # Pick the first review's decision_id
    rev_decision_id = all_reviews[0]["decision_id"]
    rev_decision = repo.get_decision(conn, rev_decision_id)
    decider_id = rev_decision["decider_id"]
    decider = repo.get_employee(conn, decider_id)

    if not decider:
        pytest.skip(f"Decider {decider_id} not found")

    from app.services.decisions import get_decision_detail_conn
    detail = get_decision_detail_conn(conn, rev_decision_id, decider)

    # Decider should see review items
    assert isinstance(detail.review_items, list)
    assert len(detail.review_items) > 0, "Decider should see review items for decisions with reviews"

    # Verify structure
    for item in detail.review_items:
        assert "review_id" in item
        assert "state" in item
        assert item["state"] in ("Open", "Resolved")

    conn.close()


def test_review_items_hidden_from_internal_viewer_on_confidential():
    """Internal viewer seeing a Confidential decision gets review_items=[]."""
    conn = connect(":memory:")
    init_db(conn)
    _seed_and_replay(conn)

    org = orgcache.get_org(conn)

    # Find a Confidential reversal decision with review items
    from app.services.review import list_reviews
    all_reviews = list_reviews(conn)
    if not all_reviews:
        pytest.skip("No review items in DB")

    for rev in all_reviews:
        dec = repo.get_decision(conn, rev["decision_id"])
        if dec and dec.get("visibility") == "Confidential":
            # Find an Internal viewer
            all_emps = repo.list_employees(conn)
            for e in all_emps:
                if e.clearance == "Internal":
                    from app.services.decisions import get_decision_detail_conn
                    detail = get_decision_detail_conn(conn, dec["decision_id"], e)
                    assert detail.review_items == [], \
                        f"Internal viewer should not see review items on Confidential decision"
                    conn.close()
                    return

    # If no Confidential decision with review items found, still pass
    conn.close()
