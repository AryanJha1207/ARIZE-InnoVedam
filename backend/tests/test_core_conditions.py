from __future__ import annotations

from app.core import (
    Org,
    PropagationEdge,
    PropagationOutcome,
    always_propagate,
    discover_impact,
    discover_impact_conditioned,
    evaluate_propagation_condition,
)
from app.core.engine import RippleEngine


def make_org(edges: list[tuple[str, str]]) -> Org:
    nodes = sorted({node for edge in edges for node in edge} | {"A"})
    work = {
        node: {
            "work_id": node,
            "program_id": "P",
            "deliverable": node,
            "owner_id": f"owner-{node}",
            "team": "Team",
            "status": "Open",
            "due_date": "2026-12-01",
            "visibility": "Internal",
        }
        for node in nodes
    }
    succ = {node: [] for node in nodes}
    for prerequisite, dependent in edges:
        succ[prerequisite].append(dependent)
    return Org({}, work, succ, [])


def ids(discovery):
    return [item.work_id for item in discovery.impact]


def test_default_condition_is_true_and_existing_discovery_is_unchanged():
    edge = PropagationEdge("A", "B")
    assert always_propagate(edge) is True
    assert evaluate_propagation_condition(edge) is PropagationOutcome.TRUE
    org = make_org([("A", "B"), ("B", "C")])
    default = discover_impact(org, "A")
    conditioned = discover_impact_conditioned(org, "A")
    assert [item.model_dump() for item in default] == [item.model_dump() for item in conditioned.impact]
    assert conditioned.review_issues == []


def test_true_edge_permits_traversal_and_false_edge_stops_it():
    org = make_org([("A", "B"), ("B", "C")])
    condition = lambda edge, decision: edge.prerequisite_work_id == "A"
    result = discover_impact_conditioned(org, "A", {"decision_id": "D1"}, condition)
    assert ids(result) == ["A", "B"]
    assert result.review_issues == []


def test_unknown_stops_traversal_and_records_edge_and_decision_for_review():
    org = make_org([("A", "B"), ("B", "C")])
    condition = lambda edge, decision: "unknown" if edge.dependent_work_id == "B" else True
    result = discover_impact_conditioned(org, "A", {"decision_id": "D7"}, condition)
    assert ids(result) == ["A"]
    assert len(result.review_issues) == 1
    issue = result.review_issues[0]
    assert issue.code == "propagation_condition_unknown"
    assert "A -> B" in issue.message and "D7" in issue.message
    assert issue.ref == "A->B;decision=D7"


def test_multiple_outcomes_cycle_safety_and_deterministic_order():
    org = make_org([("A", "B"), ("A", "C"), ("B", "D"), ("C", "D"), ("D", "A")])

    def condition(edge, decision):
        outcomes = {("A", "B"): True, ("A", "C"): False, ("B", "D"): True,
                    ("D", "A"): PropagationOutcome.UNKNOWN}
        return outcomes.get((edge.prerequisite_work_id, edge.dependent_work_id), True)

    first = discover_impact_conditioned(org, "A", {"decision_id": "D2"}, condition)
    second = discover_impact_conditioned(org, "A", {"decision_id": "D2"}, condition)
    assert ids(first) == ["A", "B", "D"]
    assert len(first.review_issues) == 1
    assert first.review_issues[0].ref == "D->A;decision=D2"
    assert [item.model_dump() for item in first.impact] == [item.model_dump() for item in second.impact]
    assert [issue.model_dump() for issue in first.review_issues] == [issue.model_dump() for issue in second.review_issues]


def test_unknown_condition_failure_is_conservatively_reviewed():
    org = make_org([("A", "B")])
    result = discover_impact_conditioned(org, "A", {"decision_id": "D3"}, lambda edge, decision: 1)
    assert ids(result) == ["A"]
    assert result.review_issues[0].code == "propagation_condition_unknown"


def test_engine_holds_actions_when_any_condition_is_unknown():
    org = make_org([("A", "B")])
    engine = RippleEngine(org, propagation_condition=lambda edge, decision: "unknown")
    created = engine.process({
        "decision_id": "D4",
        "status": "Approved",
        "root_work_id": "A",
        "decider_id": "decider",
        "visibility": "Internal",
        "timestamp": "2026-11-28T00:00:00",
    })
    record = engine.decisions["D4"]
    assert created == []
    assert engine.notifications == {}
    assert record["review_issues"][0]["ref"] == "A->B;decision=D4"
    assert any(event["event"] == "propagation_needs_review" for event in engine.audit)
