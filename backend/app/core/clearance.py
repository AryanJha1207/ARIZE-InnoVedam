"""Central clearance ranking and comparison policy."""

CLEARANCE_RANK = {"Internal": 0, "Confidential": 1}


def can_view(clearance: str, visibility: str) -> bool:
    try:
        clearance_rank = CLEARANCE_RANK.get(clearance)
        visibility_rank = CLEARANCE_RANK.get(visibility)
    except TypeError:
        return False
    # Unknown policy values never grant access. Ingestion reports the invalid
    # values; this runtime guard keeps direct callers fail-closed as well.
    return clearance_rank is not None and visibility_rank is not None and clearance_rank >= visibility_rank
