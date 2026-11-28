"""Pure deterministic priority scoring and team ranking (guidance only, never changes scope/recipients)."""
from __future__ import annotations

import re
from collections import deque
from datetime import date, datetime, timedelta
from typing import Any

from .config.settings import BAND_HIGH, BAND_LOW, DEFAULT_SEVERITY, SEVERITY, URGENCY_SCALE_DAYS

_SLIP_RE = re.compile(
    r"\bby\s+(?:up\s+to\s+)?(\d+)\s+(working\s+days?|business\s+days?|days?|weeks?)\b",
    re.IGNORECASE,
)


def _get_field(obj: Any, key: str, default: Any = None) -> Any:
    if isinstance(obj, dict):
        return obj.get(key, default)
    return getattr(obj, key, default)


def _parse_date(val: Any) -> date | None:
    if val is None:
        return None
    if isinstance(val, datetime):
        return val.date()
    if isinstance(val, date):
        return val
    text = str(val).strip()
    if not text:
        return None
    # Handle "YYYY-MM-DD", "YYYY-MM-DD HH:MM:SS", or ISO with offset
    date_part = text[:10]
    try:
        return date.fromisoformat(date_part)
    except ValueError:
        return None


def parse_slip(text: str | None) -> int | None:
    """Extract upper-bound working days from 'by N working days' or 'by N weeks' (5 days/week)."""
    if not text:
        return None
    best: int | None = None
    for match in _SLIP_RE.finditer(text):
        n = int(match.group(1))
        unit = match.group(2).lower()
        days = n * 5 if unit.startswith("week") else n
        if best is None or days > best:
            best = days
    return best


def add_working_days(start: date | str, n: int) -> date:
    """Add n working days (skipping Saturday and Sunday)."""
    d = _parse_date(start)
    if d is None:
        raise ValueError(f"Invalid date: {start!r}")
    if n <= 0:
        return d
    remaining = n
    cur = d
    while remaining > 0:
        cur += timedelta(days=1)
        if cur.weekday() < 5:  # Mon=0 .. Fri=4
            remaining -= 1
    return cur


def downstream_counts(
    affected_ids: set[str] | list[str],
    edges: list[tuple[str, str]],
) -> dict[str, int]:
    """Count OTHER affected items reachable downstream from each affected item."""
    affected_set = set(affected_ids)
    adj: dict[str, list[str]] = {}
    for prereq, dep in edges:
        if prereq in affected_set and dep in affected_set:
            adj.setdefault(prereq, []).append(dep)

    counts: dict[str, int] = {}
    for start in sorted(affected_set):
        visited: set[str] = {start}
        queue: deque[str] = deque([start])
        while queue:
            cur = queue.popleft()
            for nxt in adj.get(cur, []):
                if nxt not in visited:
                    visited.add(nxt)
                    queue.append(nxt)
        counts[start] = len(visited) - 1
    return counts


def score_items(
    decision: Any,
    impact: list[Any],
    work: dict[str, Any],
    edges: list[tuple[str, str]],
) -> list[dict[str, Any]]:
    """Score each affected item deterministically; returns list sorted by (-score, work_id)."""
    decision_type = str(_get_field(decision, "decision_type", "Other") or "Other")
    severity = SEVERITY.get(decision_type, DEFAULT_SEVERITY)
    decision_date = _parse_date(_get_field(decision, "timestamp"))
    max_slip_days = parse_slip(_get_field(decision, "decision_text"))

    affected_ids = {str(_get_field(i, "work_id")) for i in impact}
    blocks_map = downstream_counts(affected_ids, edges)

    scored: list[dict[str, Any]] = []
    for item in impact:
        wid = str(_get_field(item, "work_id"))
        depth = int(_get_field(item, "depth", 0))
        notify_owner = bool(_get_field(item, "notify_owner", True))
        w = work.get(wid)
        if w is None:
            continue

        team = str(_get_field(w, "team", ""))
        owner_id = str(_get_field(w, "owner_id", _get_field(item, "owner_id", "")))
        deliverable = str(_get_field(w, "deliverable", ""))
        due = _parse_date(_get_field(w, "due_date"))

        if due is not None and decision_date is not None:
            days_to_due = max((due - decision_date).days, 0)
        else:
            days_to_due = 0

        urgency = 1.0 / (1.0 + days_to_due / URGENCY_SCALE_DAYS)
        blocks = blocks_map.get(wid, 0)
        raw_score = severity * (1.0 / max(depth, 1)) * urgency * (1.0 + blocks)
        score = round(raw_score, 3)

        if depth == 0:
            why = (
                f"{deliverable} due in {days_to_due} day(s), is the decision's root, "
                f"blocks {blocks} other affected item(s)"
            )
        else:
            why = (
                f"{deliverable} due in {days_to_due} day(s), {depth} hop(s) from the decision, "
                f"blocks {blocks} other affected item(s)"
            )

        scored.append(
            {
                "work_id": wid,
                "team": team,
                "owner_id": owner_id,
                "deliverable": deliverable,
                "score": score,
                "depth": depth,
                "days_to_due": days_to_due,
                "blocks": blocks,
                "max_slip_days": max_slip_days,
                "notify_owner": notify_owner,
                "why": why,
            }
        )

    scored.sort(key=lambda x: (-x["score"], x["work_id"]))
    return scored


def rank_teams(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Aggregate item scores per team, assign High/Medium/Low bands, and sort by (-score, team)."""
    if not items:
        return []

    by_team: dict[str, list[dict[str, Any]]] = {}
    for item in items:
        by_team.setdefault(item["team"], []).append(item)

    team_rows: list[dict[str, Any]] = []
    for team, t_items in by_team.items():
        ordered_items = sorted(t_items, key=lambda x: (-x["score"], x["work_id"]))
        team_score = round(sum(x["score"] for x in ordered_items), 3)
        top_item = ordered_items[0]
        team_rows.append(
            {
                "team": team,
                "score": team_score,
                "band": "Low",
                "items": ordered_items,
                "why": top_item["why"],
            }
        )

    top_team_score = max(r["score"] for r in team_rows)
    for row in team_rows:
        if top_team_score <= 0:
            row["band"] = "Low"
        else:
            ratio = row["score"] / top_team_score
            if ratio >= BAND_HIGH:
                row["band"] = "High"
            elif ratio >= BAND_LOW:
                row["band"] = "Medium"
            else:
                row["band"] = "Low"

    team_rows.sort(key=lambda r: (-r["score"], r["team"]))
    return team_rows
