"""Pure deterministic insights builder and server-side redaction helper."""
from __future__ import annotations

from copy import deepcopy
from datetime import datetime
from typing import Any

from .coordination import notification_efficiency, pending_acknowledgements, recipient_actions
from .priority import rank_teams, score_items

PRIORITY_LABEL = "Priority guidance (heuristic, not measured business impact)"


def build_insights(
    decision: Any,
    impact: list[Any],
    work: dict[str, Any],
    edges: list[tuple[str, str]],
    employees: dict[str, Any],
    rows: list[dict[str, str]],
    redacted_by_recipient: dict[str, bool],
    notifications: list[Any] | None = None,
    as_of: datetime | str | None = None,
    correction: bool = False,
) -> dict[str, Any]:
    """Build deterministic priority, efficiency, actions, and optional acknowledgement insights."""
    items = score_items(decision, impact, work, edges)
    teams = rank_teams(items)
    actions = recipient_actions(
        rows=rows,
        decision=decision,
        impact=impact,
        work=work,
        redacted_by_recipient=redacted_by_recipient,
        correction=correction,
    )
    n_notified = len(actions)
    efficiency = notification_efficiency(n_notified, len(employees))

    acks = None
    if notifications is not None and as_of is not None:
        acks = pending_acknowledgements(notifications, as_of)

    return {
        "priority": {
            "label": PRIORITY_LABEL,
            "items": items,
            "teams": teams,
        },
        "efficiency": efficiency,
        "actions": actions,
        "acknowledgements": acks,
    }


def restrict_insights(insights: dict[str, Any] | None, viewer_id: str) -> dict[str, Any] | None:
    """Redact insights for under-cleared viewers: keep only viewer's own items and actions."""
    if insights is None:
        return None

    priority = insights.get("priority") or {}
    own_items = []
    for item in priority.get("items", []):
        if item.get("owner_id") == viewer_id:
            filtered = deepcopy(item)
            filtered.pop("team", None)
            filtered.pop("blocks", None)
            filtered.pop("why", None)
            own_items.append(filtered)

    all_actions = insights.get("actions") or {}
    own_actions = (
        {viewer_id: deepcopy(all_actions[viewer_id])}
        if viewer_id in all_actions
        else {}
    )

    return {
        "priority": {
            "label": priority.get("label", PRIORITY_LABEL),
            "items": own_items,
            "teams": [],
        },
        "efficiency": None,
        "actions": own_actions,
        "acknowledgements": None,
    }
