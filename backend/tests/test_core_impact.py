from __future__ import annotations

import random

import pytest

from app.core import Org, discover_impact, excluded_items, select_recipients


def make_org(programs: list[str], edges: list[tuple[str, str]]) -> Org:
    work = {
        f"W{i}": {
            "work_id": f"W{i}",
            "program_id": program,
            "deliverable": f"Deliverable {i}",
            "owner_id": f"E{i}",
            "team": "Team",
            "status": "Closed" if i == 2 else "Open",
            "due_date": "2026-12-01",
            "visibility": "Internal",
        }
        for i, program in enumerate(programs)
    }
    succ = {work_id: [] for work_id in work}
    for prerequisite, dependent in edges:
        succ[prerequisite].append(dependent)
    return Org(employees={}, work=work, succ=succ, decisions=[], raw_edges=edges)


def test_impact_is_transitive_directional_and_includes_closed_nodes():
    org = make_org(["P1"] * 5 + ["P2"], [("W0", "W1"), ("W1", "W2"), ("W2", "W3")])
    result = discover_impact(org, "W0")
    assert [item.work_id for item in result] == ["W0", "W1", "W2", "W3"]
    assert [(item.depth, item.kind) for item in result] == [
        (0, "root"), (1, "direct"), (2, "indirect"), (3, "indirect")
    ]
    assert result[2].path == ["W0", "W1", "W2"]
    assert result[2].via_work_id == "W1"
    assert not result[2].notify_owner
    assert "closed" in result[2].reason
    assert "W0" not in [item.work_id for item in discover_impact(org, "W1")]


def test_cycle_is_safe_and_output_is_deterministic():
    org = make_org(["P1"] * 4, [("W0", "W2"), ("W0", "W1"), ("W1", "W3"), ("W2", "W3"), ("W3", "W0")])
    first = discover_impact(org, "W0")
    second = discover_impact(org, "W0")
    assert [item.work_id for item in first] == ["W0", "W1", "W2", "W3"]
    assert [item.model_dump() for item in first] == [item.model_dump() for item in second]
    assert first[-1].path == ["W0", "W1", "W3"]


def test_closed_root_is_in_scope_but_does_not_notify_its_owner():
    org = make_org(["P1", "P1"], [("W0", "W1")])
    org.work["W0"]["status"] = "Closed"
    impact = discover_impact(org, "W0")
    assert [item.work_id for item in impact] == ["W0", "W1"]
    assert not impact[0].notify_owner
    recipients = select_recipients(org, {"decider_id": "E0"}, impact)
    assert list(recipients) == ["E1"]


def test_exclusions_only_cover_unreached_items_in_root_program():
    org = make_org(["P1"] * 4 + ["P2"], [("W0", "W1")])
    impact = discover_impact(org, "W0")
    excluded = excluded_items(org, "W0", impact)
    assert [item.work_id for item in excluded] == ["W2", "W3"]
    assert all(item.reason == "no dependency path from root (R2)" for item in excluded)


def test_random_dags_match_independent_reachability():
    rng = random.Random(20261128)
    for _ in range(40):
        count = rng.randint(2, 14)
        ids = [f"W{i}" for i in range(count)]
        edges = [(ids[i], ids[j]) for i in range(count) for j in range(i + 1, count) if rng.random() < 0.18]
        org = make_org(["P1"] * count, edges)
        adjacency = {work_id: set() for work_id in ids}
        for prerequisite, dependent in edges:
            adjacency[prerequisite].add(dependent)
        for root in ids:
            expected = {root}
            pending = [root]
            while pending:
                node = pending.pop()
                for child in adjacency[node] - expected:
                    expected.add(child)
                    pending.append(child)
            actual = {item.work_id for item in discover_impact(org, root)}
            assert actual == expected


def test_missing_root_fails_explicitly():
    with pytest.raises(KeyError):
        discover_impact(make_org(["P1"], []), "missing")
