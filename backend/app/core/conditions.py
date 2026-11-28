"""Small, deterministic three-valued dependency-condition interface."""
from __future__ import annotations

from dataclasses import dataclass
from enum import Enum
from typing import Any, Callable, Mapping


class PropagationOutcome(str, Enum):
    TRUE = "true"
    FALSE = "false"
    UNKNOWN = "unknown"


@dataclass(frozen=True, order=True)
class PropagationEdge:
    """Canonical edge passed to a condition evaluator (prerequisite → dependent)."""

    prerequisite_work_id: str
    dependent_work_id: str
    relationship: str = "requires"


PropagationCondition = Callable[[PropagationEdge, Mapping[str, Any] | None], Any]


def always_propagate(edge: PropagationEdge, decision: Mapping[str, Any] | None = None) -> bool:
    """Default policy: all valid dataset dependency edges propagate."""
    return True


def normalize_condition_result(value: Any) -> PropagationOutcome:
    """Normalize supported evaluator results; unrecognized values fail closed."""
    if value is True:
        return PropagationOutcome.TRUE
    if value is False:
        return PropagationOutcome.FALSE
    if isinstance(value, PropagationOutcome):
        return value
    if isinstance(value, str):
        normalized = value.strip().lower()
        if normalized == "true":
            return PropagationOutcome.TRUE
        if normalized == "false":
            return PropagationOutcome.FALSE
        if normalized == "unknown":
            return PropagationOutcome.UNKNOWN
    return PropagationOutcome.UNKNOWN


def evaluate_propagation_condition(
    edge: PropagationEdge,
    decision: Mapping[str, Any] | None = None,
    condition: PropagationCondition | None = None,
) -> PropagationOutcome:
    """Evaluate and normalize one edge condition; evaluator errors mean Unknown."""
    evaluator = condition or always_propagate
    try:
        return normalize_condition_result(evaluator(edge, decision))
    except Exception:
        return PropagationOutcome.UNKNOWN
