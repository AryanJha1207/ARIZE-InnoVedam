def reconcile_status(before: str) -> str:
    """R5: untouched (Pending) actions are withdrawn; anything already acted on needs a human decision
    (compensating action). Completed work is never silently erased. Already withdrawn/review stays."""
    if before == "Pending":
        return "Withdrawn"
    if before in ("Acknowledged", "InProgress", "Completed", "Blocked"):
        return "ReviewRequired"
    return before
