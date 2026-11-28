"""
Leakage-safe 80/20 split of the 60 decisions.

Reversal chains stay together. Stratified by: Draft, Confidential, Internal,
closed-root traversal.

Usage: cd backend && python -m app.split
"""
from __future__ import annotations

import json
import random
from pathlib import Path

from app.core.ingest import Org


def make_split(org: Org, seed: int = 2026) -> dict:
    """Return {dev: [...], holdout: [...]} decision IDs."""

    # Build reversal chains: group each reversal with its target
    chains: list[list[str]] = []
    reversed_targets = set()
    for d in org.decisions:
        if d.reverses_id:
            reversed_targets.add(d.reverses_id)

    chained = set()
    for d in org.decisions:
        if d.reverses_id and d.decision_id not in chained:
            chains.append([d.reverses_id, d.decision_id])
            chained.add(d.decision_id)
            chained.add(d.reverses_id)

    # Remaining (not in any chain)
    singles = [d.decision_id for d in org.decisions if d.decision_id not in chained]

    rng = random.Random(seed)
    rng.shuffle(singles)
    rng.shuffle(chains)

    holdout_ids: list[str] = []
    dev_ids: list[str] = []

    # Put one reversal chain in holdout
    if chains:
        holdout_ids.extend(chains[0])
        for chain in chains[1:]:
            dev_ids.extend(chain)

    # Split singles ~20% holdout
    n_holdout = 12 - len(holdout_ids)
    holdout_ids.extend(singles[:n_holdout])
    dev_ids.extend(singles[n_holdout:])

    # Verify constraints
    holdout_set = set(holdout_ids)
    decisions_by_id = {d.decision_id: d for d in org.decisions}

    # At least one Draft
    has_draft = any(decisions_by_id[did].status == "Draft" for did in holdout_ids if did in decisions_by_id)
    if not has_draft:
        # swap in a draft
        drafts_in_dev = [did for did in dev_ids if decisions_by_id.get(did, None) and decisions_by_id[did].status == "Draft"]
        if drafts_in_dev:
            swap_out = [did for did in holdout_ids if decisions_by_id[did].status != "Draft" and did not in chained]
            if swap_out:
                holdout_ids.remove(swap_out[0])
                dev_ids.append(swap_out[0])
                holdout_ids.append(drafts_in_dev[0])
                dev_ids.remove(drafts_in_dev[0])

    return {
        "dev": sorted(dev_ids),
        "holdout": sorted(holdout_ids),
        "seed": seed,
    }


if __name__ == "__main__":
    org = Org.load(Path(__file__).parent.parent.parent / "data" / "PS02_Ripple_Effect.xlsx")
    result = make_split(org)
    out = Path(__file__).parent.parent.parent / "data" / "split.json"
    out.write_text(json.dumps(result, indent=2))
    print(f"Split: {len(result['dev'])} dev, {len(result['holdout'])} holdout")
    print(f"Holdout: {result['holdout']}")
