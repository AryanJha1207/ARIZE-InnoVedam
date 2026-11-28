"""Leakage-safe, stratified 80/20 split (48 dev / 12 holdout) for workbook decisions.

Split unit is the reversal chain: a reversal decision and its target always land
in the same split so sequential reversal evaluation is never broken.
"""
from __future__ import annotations

import argparse
import json
import random
from collections import deque
from pathlib import Path
from typing import Any

from app.interpret._org_adapter import get_decisions, get_dependencies, get_work_items

DEFAULT_SEED = 2026
HOLDOUT_SIZE = 12


def _reachable_from_root(
    root_work_id: str,
    dependencies: list[tuple[str, str]],
) -> list[str]:
    """Traverse prerequisite -> dependent from root_work_id (cycle-safe)."""
    adj: dict[str, list[str]] = {}
    for dep, prereq in dependencies:
        adj.setdefault(prereq, []).append(dep)

    visited: set[str] = {root_work_id}
    order: list[str] = [root_work_id]
    queue: deque[str] = deque([root_work_id])
    while queue:
        cur = queue.popleft()
        for nxt in adj.get(cur, []):
            if nxt not in visited:
                visited.add(nxt)
                order.append(nxt)
                queue.append(nxt)
    return order


def _traverses_closed_item(
    decision: dict[str, Any],
    work_items: dict[str, dict[str, Any]],
    dependencies: list[tuple[str, str]],
) -> bool:
    root = decision.get("root_work_id")
    if not root:
        return False
    for wid in _reachable_from_root(str(root), dependencies):
        item = work_items.get(wid)
        if item and item.get("status") == "Closed":
            return True
    return False


def _group_reversal_chains(decisions: list[dict[str, Any]]) -> list[list[dict[str, Any]]]:
    """Group decisions into connected components along reverses_id links."""
    by_id = {d["decision_id"]: d for d in decisions}
    adj: dict[str, set[str]] = {d["decision_id"]: set() for d in decisions}
    for d in decisions:
        rev = d.get("reverses_id")
        if rev and rev in by_id:
            adj[d["decision_id"]].add(rev)
            adj[rev].add(d["decision_id"])

    seen: set[str] = set()
    groups: list[list[dict[str, Any]]] = []
    for d in decisions:
        did = d["decision_id"]
        if did in seen:
            continue
        comp_ids: list[str] = []
        queue: deque[str] = deque([did])
        seen.add(did)
        while queue:
            cur = queue.popleft()
            comp_ids.append(cur)
            for nxt in sorted(adj[cur]):
                if nxt not in seen:
                    seen.add(nxt)
                    queue.append(nxt)
        comp = sorted((by_id[cid] for cid in comp_ids), key=lambda x: x["decision_id"])
        groups.append(comp)
    return groups


def _is_valid_holdout(
    holdout: list[dict[str, Any]],
    work_items: dict[str, dict[str, Any]],
    dependencies: list[tuple[str, str]],
) -> bool:
    if len(holdout) != HOLDOUT_SIZE:
        return False
    drafts = sum(1 for d in holdout if d.get("status") == "Draft")
    reversals = sum(1 for d in holdout if d.get("reverses_id"))
    confidential = sum(1 for d in holdout if d.get("visibility") == "Confidential")
    internal = sum(1 for d in holdout if d.get("visibility") == "Internal")
    closed_traversed = sum(
        1 for d in holdout if _traverses_closed_item(d, work_items, dependencies)
    )
    return (
        drafts >= 1
        and reversals >= 1
        and confidential >= 3
        and internal >= 3
        and closed_traversed >= 1
    )


def compute_split(
    decisions: list[dict[str, Any]],
    work_items: dict[str, dict[str, Any]],
    dependencies: list[tuple[str, str]],
    seed: int = DEFAULT_SEED,
) -> dict[str, Any]:
    """Compute a reproducible, stratified 80/20 dev/holdout split."""
    ordered = sorted(decisions, key=lambda d: (d.get("timestamp", ""), d["decision_id"]))
    groups = _group_reversal_chains(ordered)
    rng = random.Random(seed)

    for attempt in range(5000):
        shuffled = list(groups)
        rng.shuffle(shuffled)
        holdout: list[dict[str, Any]] = []
        for g in shuffled:
            if len(holdout) + len(g) <= HOLDOUT_SIZE:
                holdout.extend(g)
            if len(holdout) == HOLDOUT_SIZE:
                break
        if _is_valid_holdout(holdout, work_items, dependencies):
            holdout_ids = sorted(d["decision_id"] for d in holdout)
            holdout_set = set(holdout_ids)
            dev_ids = sorted(
                d["decision_id"] for d in ordered if d["decision_id"] not in holdout_set
            )
            return {
                "seed": seed,
                "attempt": attempt,
                "dev": dev_ids,
                "holdout": holdout_ids,
            }
    raise RuntimeError("Could not satisfy stratified holdout constraints.")


def make_split(org: Any, seed: int = DEFAULT_SEED) -> dict[str, Any]:
    """Return {dev: [...], holdout: [...], seed: ...} from an Org object (B2 compatibility)."""
    return compute_split(
        list(get_decisions(org).values()),
        get_work_items(org),
        get_dependencies(org),
        seed=seed,
    )


def load_split(split_path: Path | None = None) -> dict[str, Any]:
    """Load split.json from data/split.json (or explicit path)."""
    path = split_path or (Path(__file__).resolve().parents[2] / "data" / "split.json")
    with path.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate stratified 80/20 decision split.")
    parser.add_argument(
        "--workbook",
        type=Path,
        default=Path(__file__).resolve().parents[2] / "data" / "PS02_Ripple_Effect.xlsx",
    )
    parser.add_argument(
        "--out",
        type=Path,
        default=Path(__file__).resolve().parents[2] / "data" / "split.json",
    )
    parser.add_argument("--seed", type=int, default=DEFAULT_SEED)
    args = parser.parse_args()

    from app.core.ingest import Org

    org = Org.load(args.workbook)
    split_data = make_split(org, seed=args.seed)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    with args.out.open("w", encoding="utf-8") as fh:
        json.dump(split_data, fh, indent=2)
    print(f"Wrote {args.out} (dev={len(split_data['dev'])}, holdout={len(split_data['holdout'])})")


if __name__ == "__main__":
    main()
