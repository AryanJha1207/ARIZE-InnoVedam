"""Tests for independent oracle (benchmark/oracle.py) and benchmark scoring/mutation detection."""
from __future__ import annotations

import copy

from app.benchmark.oracle import compute_expected_outcomes
from app.benchmark.run import evaluate_outcomes
from tests.fixtures.workbook_data import load_mock_org


def test_oracle_matches_verified_dataset_semantics() -> None:
    org = load_mock_org()
    outcomes = compute_expected_outcomes(org)
    assert len(outcomes) == 60

    assert outcomes["B001"].affected_work == {
        "W002",
        "W003",
        "W004",
        "W005",
        "W006",
        "W009",
        "W010",
    }

    b008 = outcomes["B008"]
    assert b008.affected_work == {"W080", "W074", "W075", "W076"}
    assert b008.recipients == {"E012", "E015", "E030"}
    assert b008.redacted_by_recipient == {"E012": True, "E015": True, "E030": False}
    assert b008.status == "Reversed"
    assert all(st == "Withdrawn" for st in b008.action_status_by_recipient.values())

    assert outcomes["B009"].affected_work == set()
    assert outcomes["B009"].recipients == set()

    b028 = outcomes["B028"]
    assert "W040" in b028.affected_work
    assert "E030" not in b028.recipients

    approved_outcomes = [o for o in outcomes.values() if o.affected_work]
    assert len(approved_outcomes) == 54
    non_reversal = [
        o for o in approved_outcomes if not org.decisions[o.decision_id].get("reverses_id")
    ]
    reversals = [
        o for o in approved_outcomes if org.decisions[o.decision_id].get("reverses_id")
    ]
    assert sum(len(o.recipients) for o in non_reversal) == 202
    assert sum(len(o.recipients) for o in reversals) == 19
    assert sum(len(o.recipients) for o in approved_outcomes) == 221
    total_redacted = sum(
        1 for o in approved_outcomes for is_red in o.redacted_by_recipient.values() if is_red
    )
    assert total_redacted == 33


def test_benchmark_perfect_agreement() -> None:
    org = load_mock_org()
    expected = compute_expected_outcomes(org)
    predicted = copy.deepcopy(expected)

    res = evaluate_outcomes(predicted, expected, split="all")
    assert res.total_decisions == 60
    assert res.f1 == 1.0
    assert res.redaction_accuracy == 1.0
    assert res.details["affected_work"]["f1"] == 1.0
    assert res.details["recipients"]["f1"] == 1.0
    assert res.details["action_status_correct"] == 1.0
    assert res.details["failures"] == []


def test_mutation_1_flipped_edge_direction_detected() -> None:
    org = load_mock_org()
    expected = compute_expected_outcomes(org)
    predicted = copy.deepcopy(expected)

    predicted["B001"].affected_work = {"W001", "W002"}
    res = evaluate_outcomes(predicted, expected, split="all")
    assert res.details["affected_work"]["f1"] < 1.0
    assert any("B001: affected_work mismatch" in f for f in res.details["failures"])


def test_mutation_2_notify_closed_owner_detected() -> None:
    org = load_mock_org()
    expected = compute_expected_outcomes(org)
    predicted = copy.deepcopy(expected)

    predicted["B008"].recipients.add("E017")
    res = evaluate_outcomes(predicted, expected, split="all")
    assert res.f1 < 1.0
    assert any("B008: recipients mismatch" in f for f in res.details["failures"])


def test_mutation_3_skip_redaction_detected() -> None:
    org = load_mock_org()
    expected = compute_expected_outcomes(org)
    predicted = copy.deepcopy(expected)

    predicted["B008"].redacted_by_recipient["E012"] = False
    res = evaluate_outcomes(predicted, expected, split="all")
    assert res.redaction_accuracy < 1.0
    assert any("B008/E012: redaction mismatch" in f for f in res.details["failures"])
