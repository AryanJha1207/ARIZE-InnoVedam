"""Tests for core priority, action table, coordination, insights redaction, and jury batching."""
from __future__ import annotations

import ast
import copy
import json
import math
from pathlib import Path

import pytest

from app.core.actions import (
    coverage_gaps,
    lint_rows,
    load_action_map,
    render_action_line,
    table_hash,
)
from app.core.coordination import (
    escalation_targets,
    loop_closure,
    notification_efficiency,
    pending_acknowledgements,
    recipient_actions,
)
from app.core.insights import build_insights, restrict_insights
from app.core.jury import normalize_rows, run_batch, score_against_key, set_f1, to_csv
from app.core.priority import add_working_days, parse_slip, rank_teams, score_items


def _worked_example_inputs():
    decision = {
        "decision_id": "B008",
        "timestamp": "2026-09-22 11:00:00",
        "program_id": "P008",
        "root_work_id": "W080",
        "decider_id": "E030",
        "decision_type": "Suspend",
        "visibility": "Confidential",
        "decision_text": "Suspend: Security review for program 08; move milestone by 5 working days.",
    }
    work = {
        "W080": {"work_id": "W080", "program_id": "P008", "deliverable": "Security review", "owner_id": "E030", "team": "Security", "status": "Open", "due_date": "2026-09-30", "visibility": "Confidential"},
        "W074": {"work_id": "W074", "program_id": "P008", "deliverable": "Launch assets", "owner_id": "E012", "team": "Marketing", "status": "Open", "due_date": "2026-09-26", "visibility": "Internal"},
        "W075": {"work_id": "W075", "program_id": "P008", "deliverable": "Sales enablement", "owner_id": "E015", "team": "Sales", "status": "Open", "due_date": "2026-10-22", "visibility": "Internal"},
        "W076": {"work_id": "W076", "program_id": "P008", "deliverable": "Support training", "owner_id": "E017", "team": "Support", "status": "Closed", "due_date": "2026-10-10", "visibility": "Internal"},
    }
    impact = [
        {"work_id": "W080", "depth": 0, "owner_id": "E030", "work_status": "Open", "notify_owner": True},
        {"work_id": "W074", "depth": 1, "owner_id": "E012", "work_status": "Open", "notify_owner": True},
        {"work_id": "W075", "depth": 2, "owner_id": "E015", "work_status": "Open", "notify_owner": True},
        {"work_id": "W076", "depth": 2, "owner_id": "E017", "work_status": "Closed", "notify_owner": False},
    ]
    edges = [("W080", "W074"), ("W074", "W075"), ("W074", "W076")]
    employees = {
        "E030": {"employee_id": "E030", "manager_id": "E028", "clearance": "Confidential"},
        "E012": {"employee_id": "E012", "manager_id": "E010", "clearance": "Internal"},
        "E015": {"employee_id": "E015", "manager_id": "E013", "clearance": "Internal"},
        "E017": {"employee_id": "E017", "manager_id": "E016", "clearance": "Internal"},
    }
    return decision, impact, work, edges, employees


def test_priority_worked_example_and_determinism() -> None:
    decision, impact, work, edges, _ = _worked_example_inputs()
    impact_snap = copy.deepcopy(impact)
    work_snap = copy.deepcopy(work)

    scored = score_items(decision, impact, work, edges)
    assert impact == impact_snap
    assert work == work_snap

    by_id = {x["work_id"]: x for x in scored}
    assert by_id["W074"]["score"] == pytest.approx(1.527, abs=0.001)
    assert by_id["W080"]["score"] == pytest.approx(1.493, abs=0.001)
    assert by_id["W076"]["score"] == pytest.approx(0.112, abs=0.001)
    assert by_id["W075"]["score"] == pytest.approx(0.076, abs=0.001)
    assert by_id["W076"]["notify_owner"] is False
    assert "is the decision's root" in by_id["W080"]["why"]

    teams = rank_teams(scored)
    bands = {t["team"]: t["band"] for t in teams}
    assert bands == {"Marketing": "High", "Security": "High", "Support": "Low", "Sales": "Low"}

    # Determinism under reversed input order
    scored_rev = score_items(decision, list(reversed(impact)), work, list(reversed(edges)))
    assert scored_rev == scored
    assert rank_teams(scored_rev) == teams


def test_priority_edge_cases_and_slip_helpers() -> None:
    assert parse_slip("move milestone by 5 working days.") == 5
    assert parse_slip("delay by 2 weeks") == 10
    assert parse_slip("no date info") is None
    assert add_working_days("2026-09-25", 1).isoformat() == "2026-09-28"  # skips Sat/Sun

    decision = {"decision_id": "X1", "timestamp": "2026-09-22", "decision_type": "UnknownType", "decision_text": "foo"}
    work = {"W1": {"work_id": "W1", "team": "Product", "owner_id": "E001", "deliverable": "Scope", "due_date": "2026-09-20", "status": "Closed"}}
    impact = [{"work_id": "W1", "depth": 0, "owner_id": "E001", "work_status": "Closed", "notify_owner": False}]
    scored = score_items(decision, impact, work, [])
    assert len(scored) == 1
    assert scored[0]["days_to_due"] == 0  # clamped at 0
    assert scored[0]["max_slip_days"] is None
    assert scored[0]["notify_owner"] is False


def test_action_table_lint_specificity_and_redaction_invariance() -> None:
    rows = load_action_map()
    assert lint_rows(rows) == []

    h1 = table_hash(rows)
    assert len(h1) == 16
    assert table_hash(list(reversed(rows))) == h1
    modified = copy.deepcopy(rows)
    modified[0]["action_text"] += "!"
    assert table_hash(modified) != h1

    # Deliberately leaky row must be caught
    leaky = copy.deepcopy(rows)
    leaky.append({"deliverable": "Scope", "decision_type": "Cancel", "audience": "redacted", "action_text": "Cancel budget $50k for {work_id}"})
    problems = lint_rows(leaky)
    assert len(problems) >= 3  # non-* decision_type, forbidden terms, amount pattern

    # Specificity order: Launch assets + Reschedule -> level 1, Launch assets + Suspend -> level 2, unknown + * -> level 4
    ctx = {"work_id": "W074", "deliverable": "Launch assets", "due_date": "2026-09-26", "program_id": "P008", "shift_text": "by up to 5 working days", "new_due_date": "2026-10-02"}
    r1 = render_action_line(rows, deliverable="Launch assets", decision_type="Reschedule", audience="full", context=ctx)
    r2 = render_action_line(rows, deliverable="Launch assets", decision_type="Suspend", audience="full", context=ctx)
    r4 = render_action_line(rows, deliverable="CustomDeliverable", decision_type="Suspend", audience="full", context=ctx)
    assert r1["level"] == 1 and not r1["default_used"]
    assert r2["level"] == 2 and not r2["default_used"]
    assert r4["level"] == 4 and r4["default_used"]

    # Redacted text must be identical across all decision types
    red_a = render_action_line(rows, deliverable="Launch assets", decision_type="Cancel", audience="redacted", context=ctx)["text"]
    red_b = render_action_line(rows, deliverable="Launch assets", decision_type="Budget revision", audience="redacted", context=ctx)["text"]
    assert red_a == red_b

    assert coverage_gaps(rows, ["Launch assets", "Unmapped"]) == [
        {"deliverable": "Unmapped", "audience": "full"},
        {"deliverable": "Unmapped", "audience": "redacted"},
    ]


def test_coordination_and_restrict_insights_no_leak() -> None:
    decision, impact, work, edges, employees = _worked_example_inputs()
    rows = load_action_map()

    eff = notification_efficiency(3, 30)
    assert eff == {"notified": 3, "total": 30, "avoided": 27, "noise_reduction_pct": 90.0}
    assert notification_efficiency(0, 0)["noise_reduction_pct"] == 0.0

    notifs = [
        {"notification_id": "N1", "decision_id": "B008", "recipient_id": "E012", "kind": "action", "status": "Pending", "created_at": "2026-09-22 11:00:00"},
        {"notification_id": "N2", "decision_id": "B008", "recipient_id": "E015", "kind": "action", "status": "Pending", "created_at": "2026-09-23 09:00:00"},
        {"notification_id": "N3", "decision_id": "B010", "recipient_id": "E012", "kind": "correction", "status": "Pending", "created_at": "2026-09-22 11:00:00"},
    ]
    acks = pending_acknowledgements(notifs, as_of="2026-09-23T12:00:00+05:30", limit_hours=24)
    assert [a["notification_id"] for a in acks] == ["N1", "N2"]
    assert acks[0]["overdue"] is True
    assert acks[1]["overdue"] is False

    esc = escalation_targets("E030", ["W080"], impact, edges, employees)
    assert esc["manager_id"] == "E028"
    assert esc["downstream_recipients"] == ["E012", "E015"]  # E017 excluded (W076 closed)
    assert esc["downstream_work_ids"] == ["W074", "W075", "W076"]

    assert loop_closure("ReviewRequired", "Acknowledged") == "Withdrawn"
    assert loop_closure("Pending", "Acknowledged") is None

    insights = build_insights(
        decision=decision,
        impact=impact,
        work=work,
        edges=edges,
        employees=employees,
        rows=rows,
        redacted_by_recipient={"E030": False, "E012": True, "E015": True},
        notifications=notifs,
        as_of="2026-09-23T12:00:00+05:30",
    )
    restricted = restrict_insights(insights, "E012")
    serialized = json.dumps(restricted).lower()
    for forbidden in ("e030", "e015", "e017", "w080", "w075", "w076", "marketing", "security", "suspend"):
        assert forbidden not in serialized
    assert restricted["efficiency"] is None
    assert restricted["acknowledgements"] is None
    assert restricted["priority"]["teams"] == []
    assert [i["work_id"] for i in restricted["priority"]["items"]] == ["W074"]


def test_jury_core_normalization_batch_f1_and_csv() -> None:
    raw_rows = [
        {"decision_id": "", "status": "Approved"},  # error: missing id
        {"decision_id": "J002", "timestamp": "2026-10-02 10:00:00", "status": "approved", "reverses_id": "J999"},
        {"decision_id": "J001", "timestamp": "2026-10-01 10:00:00", "status": "DRAFT", "reverses_id": float("nan")},
        {"decision_id": "J001", "timestamp": "2026-10-01 10:00:00", "status": "Draft"},  # duplicate warning
    ]
    norm, issues = normalize_rows(raw_rows)
    assert [r["decision_id"] for r in norm] == ["J001", "J002"]
    assert any(i["code"] == "missing_decision_id" and i["severity"] == "error" for i in issues)
    assert any(i["code"] == "duplicate_decision_id" and i["severity"] == "warning" for i in issues)
    assert any(i["code"] == "unknown_reversal_target" and i["severity"] == "warning" for i in issues)

    held: list[str] = []
    results = run_batch(
        norm,
        process_fn=lambda r: {"affected_work": ["W001"], "recipients": ["E003"], "notifications": [{"recipient_id": "E003", "status": "Pending", "redacted": False}]},
        hold_fn=lambda r: held.append(r["decision_id"]),
    )
    assert held == ["J001"]
    assert results[0]["affected_work"] == [] and results[0]["recipients"] == []
    assert results[1]["affected_work"] == ["W001"]

    assert set_f1(set(), set()) == 1.0
    score = score_against_key(results, {"J001": {"affected_work": [], "recipients": []}, "J002": {"affected_work": ["W001"], "recipients": ["E003"]}})
    assert score["affected_work_f1"] == 1.0
    assert score["recipients_f1"] == 1.0

    csv_out = to_csv(results)
    assert "decision_id,status,affected_work,recipients" in csv_out
    assert "J002,Approved,W001,E003" in csv_out


def test_core_has_no_fastapi_sqlite_or_llm_imports() -> None:
    core_dir = Path(__file__).resolve().parents[1] / "app" / "core"
    forbidden_roots = {"fastapi", "sqlite3"}
    for py_file in core_dir.rglob("*.py"):
        tree = ast.parse(py_file.read_text(encoding="utf-8"))
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                for alias in node.names:
                    assert alias.name.split(".")[0] not in forbidden_roots, py_file
                    assert "llm" not in alias.name.split("."), py_file
            elif isinstance(node, ast.ImportFrom) and node.module:
                assert node.module.split(".")[0] not in forbidden_roots, py_file
                assert "llm" not in node.module.split("."), py_file
