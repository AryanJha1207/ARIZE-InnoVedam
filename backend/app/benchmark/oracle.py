"""Independent rules oracle derived directly from R1-R5 using plain networkx.

NEVER import app.core or app.engine here; independence is the point of the benchmark.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

import networkx as nx

from app.interpret._org_adapter import get_decisions, get_dependencies, get_employees, get_work_items

CLEARANCE_RANK: dict[str, int] = {"Internal": 0, "Confidential": 1}


@dataclass
class OracleDecisionOutcome:
    decision_id: str
    status: str
    affected_work: set[str] = field(default_factory=set)
    recipients: set[str] = field(default_factory=set)
    redacted_by_recipient: dict[str, bool] = field(default_factory=dict)
    action_status_by_recipient: dict[str, str] = field(default_factory=dict)


def compute_expected_outcomes(
    org: Any,
    decision_ids: list[str] | None = None,
) -> dict[str, OracleDecisionOutcome]:
    """Compute expected outcomes for decisions sequentially in timestamp order."""
    work = get_work_items(org)
    employees = get_employees(org)
    deps = get_dependencies(org)
    all_decisions = get_decisions(org)

    # R2: impact flows prerequisite -> dependent
    graph = nx.DiGraph()
    for wid in work:
        graph.add_node(wid)
    for dep, prereq in deps:
        graph.add_edge(prereq, dep)

    ordered = sorted(
        all_decisions.values(),
        key=lambda d: (d.get("timestamp", ""), d["decision_id"]),
    )
    allowed_ids = set(decision_ids) if decision_ids is not None else None

    outcomes: dict[str, OracleDecisionOutcome] = {}
    for dec in ordered:
        did = dec["decision_id"]
        status = dec.get("status", "Draft")
        vis = dec.get("visibility", "Internal")
        rev_id = dec.get("reverses_id")

        # R1: only Approved decisions trigger actions
        if status != "Approved":
            outcome = OracleDecisionOutcome(decision_id=did, status=status)
            if allowed_ids is None or did in allowed_ids:
                outcomes[did] = outcome
            continue

        # R5: reversal reuses the referenced decision's stored scope
        if rev_id and rev_id in outcomes:
            target = outcomes[rev_id]
            affected = set(target.affected_work)
            recipients = set(target.recipients)
            for r, prev_status in list(target.action_status_by_recipient.items()):
                target.action_status_by_recipient[r] = (
                    "Withdrawn" if prev_status == "Pending" else "ReviewRequired"
                )
            target.status = "Reversed"
        else:
            root = dec["root_work_id"]
            if root in graph:
                affected = set(nx.descendants(graph, root)) | {root}
            else:
                affected = {root}
            # R3: distinct owners of Open affected items; closed traversed, not notified
            recipients = {
                work[wid]["owner_id"]
                for wid in affected
                if wid in work and work[wid].get("status") == "Open"
            }

        # R4: clearance < decision visibility -> redacted
        vis_rank = CLEARANCE_RANK.get(vis, 0)
        redacted_map: dict[str, bool] = {}
        status_map: dict[str, str] = {}
        for r in sorted(recipients):
            emp = employees.get(r, {})
            emp_rank = CLEARANCE_RANK.get(emp.get("clearance", "Internal"), 0)
            redacted_map[r] = emp_rank < vis_rank
            status_map[r] = "Pending"

        outcome = OracleDecisionOutcome(
            decision_id=did,
            status="Approved",
            affected_work=affected,
            recipients=recipients,
            redacted_by_recipient=redacted_map,
            action_status_by_recipient=status_map,
        )
        outcomes[did] = outcome

    if allowed_ids is not None:
        return {did: out for did, out in outcomes.items() if did in allowed_ids}
    return outcomes
