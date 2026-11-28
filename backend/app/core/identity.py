"""Deterministic notification identity shared by B1 and B2."""
from __future__ import annotations

import hashlib


def notification_id(decision_id: str, recipient_id: str, kind: str) -> str:
    """Return the full SHA-256 idempotency identity required by the API contract."""
    return hashlib.sha256(f"{decision_id}|{recipient_id}|{kind}".encode()).hexdigest()
