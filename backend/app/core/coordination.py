"""Pure deterministic coordination helpers: efficiency, overdue acks, escalation, loop closure, actions."""
from __future__ import annotations

from collections import deque
from datetime import datetime, timedelta, timezone
from typing import Any

from .actions import build_item_context, render_action_line
from .config.settings import ACK_LIMIT_HOURS, LOOP_CLOSE_ON

IST = timezone(timedelta(hours=5, minutes=30))


def _get(obj: Any, key: str, default: Any = None) -> Any:
    if isinstance(obj, dict):
        return obj.get(key, default)
    return getattr(obj, key, default)


def _parse_ts_ist(val: Any) -> datetime | None:
    if val is None:
        return None
    if isinstance(val, datetime):
        return val if val.tzinfo is not None else val.replace(tzinfo=IST)
    text = str(val).strip()
    if not text:
        return None
    normalized = text.replace(" ", "T", 1) if " " in text and "T" not in text else text
    try:
        dt = datetime.fromisoformat(normalized)
    except ValueError:
        return None
    return dt if dt.tzinfo is not None else dt.replace(tzinfo=IST)


def notification_efficiency(n_notified: int, n_employees: int) -> dict[str, Any]:
    """Compute targeted notification efficiency and noise reduction percentage."""
    if n_employees <= 0:
        return {
            "notified": n_notified,
            "total": n_employees,
            "avoided": 0,
            "noise_reduction_pct": 0.0,
        }
    notified = max(0, min(n_notified, n_employees))
    avoided = max(0, n_employees - notified)
    pct = round((avoided / n_employees) * 100.0, 1)
    return {
        "notified": notified,
        "total": n_employees,
        "avoided": avoided,
        "noise_reduction_pct": pct,
    }


def pending_acknowledgements(
    notifications: list[Any],
    as_of: datetime | str,
    limit_hours: float = ACK_LIMIT_HOURS,
) -> list[dict[str, Any]]:
    """Return Pending 'action' notifications with age_hours and overdue flag, sorted oldest first."""
    ref_dt = _parse_ts_ist(as_of)
    if ref_dt is None:
        raise ValueError(f"Invalid as_of timestamp: {as_of!r}")

    out: list[dict[str, Any]] = []
    for n in notifications:
        if _get(n, "kind") != "action" or _get(n, "status") != "Pending":
            continue
        created_raw = _get(n, "created_at") or _get(n, "timestamp")
        created_dt = _parse_ts_ist(created_raw)
        if created_dt is None:
            continue
        age_hours = round(max((ref_dt - created_dt).total_seconds() / 3600.0, 0.0), 2)
        out.append(
            {
                "notification_id": _get(n, "notification_id"),
                "decision_id": _get(n, "decision_id"),
                "recipient_id": _get(n, "recipient_id"),
                "created_at": str(created_raw),
                "age_hours": age_hours,
                "overdue": age_hours >= limit_hours,
            }
        )

    out.sort(key=lambda x: (-x["age_hours"], str(x["notification_id"])))
    return out


def escalation_targets(
    recipient_id: str,
    work_ids: list[str] | set[str],
    impact: list[Any],
    edges: list[tuple[str, str]],
    employees: dict[str, Any],
) -> dict[str, Any]:
    """Identify manager and downstream open-item recipients when a notification is Blocked."""
    emp = employees.get(recipient_id)
    manager_id = _get(emp, "manager_id") if emp is not None else None

    impact_by_id = {str(_get(i, "work_id")): i for i in impact}
    affected_set = set(impact_by_id.keys())
    blocked_roots = {str(w) for w in work_ids if str(w) in affected_set}

    adj: dict[str, list[str]] = {}
    for prereq, dep in edges:
        if prereq in affected_set and dep in affected_set:
            adj.setdefault(prereq, []).append(dep)

    visited: set[str] = set(blocked_roots)
    queue: deque[str] = deque(sorted(blocked_roots))
    downstream_work: set[str] = set()
    while queue:
        cur = queue.popleft()
        for nxt in adj.get(cur, []):
            if nxt not in visited:
                visited.add(nxt)
                downstream_work.add(nxt)
                queue.append(nxt)

    downstream_recipients: set[str] = set()
    for wid in downstream_work:
        item = impact_by_id[wid]
        if bool(_get(item, "notify_owner", False)):
            owner = str(_get(item, "owner_id", ""))
            if owner and owner != recipient_id:
                downstream_recipients.add(owner)

    return {
        "manager_id": manager_id,
        "downstream_recipients": sorted(downstream_recipients),
        "downstream_work_ids": sorted(downstream_work),
    }


def loop_closure(original_status: str, correction_status: str) -> str | None:
    """Close ReviewRequired original notification as Withdrawn when correction is acted upon."""
    if original_status == "ReviewRequired" and correction_status in LOOP_CLOSE_ON:
        return "Withdrawn"
    return None


def recipient_actions(
    rows: list[dict[str, str]],
    decision: Any,
    impact: list[Any],
    work: dict[str, Any],
    redacted_by_recipient: dict[str, bool],
    correction: bool = False,
) -> dict[str, list[dict[str, Any]]]:
    """Generate per-recipient action lines from action_map.csv for Open (notify_owner) items."""
    decision_type = str(_get(decision, "decision_type", "Other") or "Other")
    by_recipient: dict[str, dict[str, dict[str, Any]]] = {}

    for item in impact:
        if not bool(_get(item, "notify_owner", False)):
            continue
        if str(_get(item, "work_status", "Open")) == "Closed":
            continue
        wid = str(_get(item, "work_id"))
        owner = str(_get(item, "owner_id", ""))
        w = work.get(wid)
        if not owner or w is None:
            continue

        if correction:
            audience = "correction"
        elif redacted_by_recipient.get(owner, False):
            audience = "redacted"
        else:
            audience = "full"

        ctx = build_item_context(decision, w)
        rendered = render_action_line(
            rows,
            deliverable=ctx["deliverable"],
            decision_type=decision_type,
            audience=audience,
            context=ctx,
        )
        by_recipient.setdefault(owner, {})[wid] = {
            "work_id": wid,
            **rendered,
        }

    return {
        owner: [items_map[wid] for wid in sorted(items_map.keys())]
        for owner, items_map in sorted(by_recipient.items())
    }
