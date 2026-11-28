"""Centralized tunables for priority guidance, action templates, and coordination."""
from __future__ import annotations

SEVERITY: dict[str, float] = {
    "Cancel": 1.0,
    "Suspend": 0.8,
    "Scope change": 0.6,
    "Budget revision": 0.5,
    "Reschedule": 0.4,
    "Reverse": 0.4,
}
DEFAULT_SEVERITY: float = 0.5
URGENCY_SCALE_DAYS: float = 7.0  # urgency = 1 / (1 + days_to_due / scale)
BAND_HIGH: float = 0.66          # team_score / top_team_score
BAND_LOW: float = 0.33
ACK_LIMIT_HOURS: float = 24.0
LOOP_CLOSE_ON: tuple[str, ...] = ("Acknowledged", "InProgress", "Completed")

SAFE_PLACEHOLDERS: frozenset[str] = frozenset({"work_id", "deliverable", "due_date"})
FULL_PLACEHOLDERS: frozenset[str] = SAFE_PLACEHOLDERS | {
    "shift_text",
    "new_due_date",
    "program_id",
}
FORBIDDEN_TERMS: tuple[str, ...] = (
    "budget",
    "salary",
    "salaries",
    "layoff",
    "layoffs",
    "cost",
    "costs",
    "revenue",
    "funding",
    "fund",
    "profit",
    "loss",
    "cancel",
    "suspend",
    "scope change",
    "decider",
)
