"""Tests for backend/app/split.py (80/20 reversal-chain stratified split)."""
from __future__ import annotations

from app.split import compute_split
from tests.fixtures.workbook_data import load_mock_org


def test_split_sizes_and_disjointness() -> None:
    org = load_mock_org()
    split = compute_split(
        list(org.decisions.values()),
        org.work,
        org.dependencies,
        seed=2026,
    )
    dev = set(split["dev"])
    holdout = set(split["holdout"])

    assert len(dev) == 48
    assert len(holdout) == 12
    assert dev.isdisjoint(holdout)
    assert dev | holdout == set(org.decisions.keys())


def test_split_keeps_reversal_chains_together() -> None:
    org = load_mock_org()
    split = compute_split(
        list(org.decisions.values()),
        org.work,
        org.dependencies,
        seed=2026,
    )
    dev = set(split["dev"])
    holdout = set(split["holdout"])

    for d in org.decisions.values():
        rev = d.get("reverses_id")
        if rev:
            in_holdout = d["decision_id"] in holdout
            target_in_holdout = rev in holdout
            assert in_holdout == target_in_holdout, (
                f"Reversal pair {d['decision_id']} -> {rev} was split!"
            )
            assert (d["decision_id"] in dev) == (rev in dev)


def test_split_holdout_stratification_constraints() -> None:
    org = load_mock_org()
    split = compute_split(
        list(org.decisions.values()),
        org.work,
        org.dependencies,
        seed=2026,
    )
    holdout_decisions = [org.decisions[did] for did in split["holdout"]]

    assert sum(1 for d in holdout_decisions if d["status"] == "Draft") >= 1
    assert sum(1 for d in holdout_decisions if d.get("reverses_id")) >= 1
    assert sum(1 for d in holdout_decisions if d["visibility"] == "Confidential") >= 3
    assert sum(1 for d in holdout_decisions if d["visibility"] == "Internal") >= 3


def test_split_is_deterministic() -> None:
    org = load_mock_org()
    s1 = compute_split(list(org.decisions.values()), org.work, org.dependencies, seed=2026)
    s2 = compute_split(list(org.decisions.values()), org.work, org.dependencies, seed=2026)
    assert s1 == s2
