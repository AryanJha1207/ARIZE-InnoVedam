"""B1 pure deterministic rules engine API.

The current B2-facing workbook Org remains available from ``app.core.ingest``.
B1 exposes its canonical, mapping-based Org as ``app.core.Org`` so B1's frozen
rules interfaces remain stable without changing B2's existing engine import.
"""
from .b1_ingest import Org, validate_org
from .impact import ImpactDiscovery, discover_impact, discover_impact_conditioned, excluded_items
from .conditions import (
    PropagationCondition, PropagationEdge, PropagationOutcome, always_propagate,
    evaluate_propagation_condition, normalize_condition_result,
)
from .policy import PolicyConfig, select_recipients, build_content, render_message
from .clearance import can_view, CLEARANCE_RANK
from .reconcile import reconcile_status
from .lifecycle import approval_gate, can_transition, ACTION_TRANSITIONS
from .reversal import plan_reversal, ReversalPlan, NotifLite
from .revision import plan_revision, RevisionPlan
from .identity import notification_id
from .models import CoreIssue, ExcludedItem, ItemRef, NotificationContent, issue_to_api

__all__ = [
    "Org", "validate_org", "ImpactDiscovery", "discover_impact", "discover_impact_conditioned",
    "excluded_items", "PropagationCondition", "PropagationEdge", "PropagationOutcome",
    "always_propagate", "evaluate_propagation_condition", "normalize_condition_result",
    "PolicyConfig", "select_recipients", "build_content", "render_message", "can_view",
    "CLEARANCE_RANK", "reconcile_status", "approval_gate", "can_transition", "ACTION_TRANSITIONS",
    "plan_reversal", "ReversalPlan", "NotifLite", "plan_revision", "RevisionPlan",
    "notification_id", "CoreIssue", "ExcludedItem", "ItemRef", "NotificationContent", "issue_to_api",
]
