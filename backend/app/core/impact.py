from __future__ import annotations
from collections import deque
from dataclasses import dataclass
from ..schemas import ImpactItem
from .models import CoreIssue as Issue, ExcludedItem
from .b1_ingest import Org
from .conditions import (
    PropagationCondition,
    PropagationEdge,
    PropagationOutcome,
    evaluate_propagation_condition,
)


@dataclass
class ImpactDiscovery:
    """Condition-aware scope and review issues; unknown edges never propagate."""

    impact: list[ImpactItem]
    review_issues: list[Issue]


def discover_impact(org: Org, root_work_id: str) -> list[ImpactItem]:
    """R2: BFS over prerequisite->dependent, root included. Visited set = cycle-safe.
    R3 flag: notify_owner is False for Closed items (traversed, not notified)."""
    return discover_impact_conditioned(org, root_work_id).impact


def discover_impact_conditioned(
    org: Org,
    root_work_id: str,
    decision: dict | None = None,
    condition: PropagationCondition | None = None,
) -> ImpactDiscovery:
    """Discover scope while evaluating each prerequisite → dependent edge.

    The default evaluator is unconditional. FALSE and UNKNOWN edges are both
    excluded from traversal; UNKNOWN additionally creates a review issue.
    """
    if root_work_id not in org.work:
        raise KeyError(root_work_id)
    seen = {root_work_id: (0, None, [root_work_id])}
    q = deque([root_work_id])
    review_issues = []
    reviewed_edges = set()
    while q:
        cur = q.popleft()
        for nxt in sorted(org.succ[cur]):
            edge = PropagationEdge(str(cur), str(nxt), "requires")
            outcome = evaluate_propagation_condition(edge, decision, condition)
            if outcome is PropagationOutcome.UNKNOWN:
                decision_id = (decision or {}).get("decision_id")
                key = (str(cur), str(nxt), str(decision_id or ""))
                if key not in reviewed_edges:
                    reviewed_edges.add(key)
                    decision_label = str(decision_id) if decision_id is not None else "(unknown)"
                    review_issues.append(Issue(
                        severity="warning",
                        code="propagation_condition_unknown",
                        message=f"Propagation condition is Unknown for edge {cur} -> {nxt} and decision {decision_label}; review is required.",
                        ref=f"{cur}->{nxt};decision={decision_label}",
                    ))
                continue
            if outcome is PropagationOutcome.FALSE:
                continue
            if nxt not in seen:
                d, _, p = seen[cur]
                seen[nxt] = (d + 1, cur, p + [nxt]); q.append(nxt)
    out = []
    for wid, (depth, via, path) in seen.items():
        w = org.work[wid]
        kind = "root" if depth == 0 else ("direct" if depth == 1 else "indirect")
        open_ = w["status"] == "Open"
        out.append(ImpactItem(work_id=wid, depth=depth, kind=kind, via_work_id=via, path=path, owner_id=w["owner_id"],
                              work_status=w["status"], notify_owner=open_,
                              reason=f"{kind}: " + " -> ".join(path) + ("" if open_ else " (closed: traversed, owner not notified)")))
    return ImpactDiscovery(
        impact=sorted(out, key=lambda i: (i.depth, i.work_id)),
        review_issues=review_issues,
    )


def excluded_items(org: Org, root_work_id: str, impact: list[ImpactItem]) -> list[ExcludedItem]:
    """Other items of the same program that were NOT reached, with the reason (for the Impact Explorer)."""
    program = org.work[root_work_id]["program_id"]
    hit = {i.work_id for i in impact}
    return [ExcludedItem(work_id=w, reason="no dependency path from root (R2)")
            for w, v in sorted(org.work.items()) if v["program_id"] == program and w not in hit]
