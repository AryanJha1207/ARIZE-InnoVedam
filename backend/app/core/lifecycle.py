def approval_gate(decision: dict) -> bool:
    """R1: only decisions whose lifecycle status is Approved may trigger actions."""
    return decision.get("status") == "Approved"


ACTION_TRANSITIONS = {
    "Pending": {"Acknowledged", "Blocked"},
    "Acknowledged": {"InProgress", "Blocked"},
    "InProgress": {"Completed", "Blocked"},
    "Blocked": {"InProgress"},
    "Completed": set(), "Withdrawn": set(), "ReviewRequired": set(),   # system-set; resolved via review queue
}


def can_transition(from_status: str, to_status: str) -> bool:
    return to_status in ACTION_TRANSITIONS.get(from_status, set())
