"""In-memory deterministic reference orchestrator over the B1 core.

B2 persists the same core plans in SQLite; B3 can evaluate a supplied decision
sequence using a fresh engine instance. This module has no persistence, HTTP,
interpretation, LLM, or benchmark responsibilities.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

from . import (
    NotifLite,
    Org,
    PolicyConfig,
    approval_gate,
    build_content,
    discover_impact,
    discover_impact_conditioned,
    notification_id,
    plan_reversal,
    select_recipients,
)
from .conditions import PropagationCondition
from ..schemas import ImpactItem


class RippleEngine:
    def __init__(
        self,
        org: Org,
        cfg: PolicyConfig = PolicyConfig(),
        propagation_condition: PropagationCondition | None = None,
    ):
        self.org, self.cfg = org, cfg
        self.propagation_condition = propagation_condition
        self.decisions = {}       # decision_id -> decision, stored impact, lifecycle state
        self.notifications = {}   # notification_id -> contract-shaped notification
        self.audit = []

    def _log(self, decision_id: str, event: str, timestamp: str, **detail) -> None:
        self.audit.append({
            "seq": len(self.audit) + 1,
            "ts": str(timestamp),
            "decision_id": decision_id,
            "event": event,
            "actor": None,
            "detail": detail,
        })

    def process(self, decision: dict) -> list[dict]:
        """Process one decision once; a Draft may later be submitted as Approved."""
        decision = dict(decision)
        decision_id = decision["decision_id"]
        previous = self.decisions.get(decision_id)
        if previous and previous.get("processed_status") == decision.get("status"):
            return []

        record = {
            "decision": decision,
            "impact": [],
            "state": decision["status"],
            "processed": False,
            "processed_status": None,
            "review_issues": [],
        }
        self.decisions[decision_id] = record
        timestamp = decision.get("timestamp", "")
        self._log(decision_id, "decision_received", timestamp, status=decision.get("status"), visibility=decision.get("visibility"))

        if not approval_gate(decision):
            self._log(decision_id, "held_no_action", timestamp, reason=f"status={decision.get('status')}")
            record["processed"] = True
            record["processed_status"] = decision.get("status")
            return []

        self._log(decision_id, "approved", timestamp)
        if decision.get("reverses_id"):
            created = self._reverse(decision)
            record["processed"] = True
            record["processed_status"] = decision.get("status")
            return created

        if self.propagation_condition is None:
            impact = discover_impact(self.org, decision["root_work_id"])
            review_issues = []
        else:
            discovery = discover_impact_conditioned(
                self.org,
                decision["root_work_id"],
                decision,
                self.propagation_condition,
            )
            impact = discovery.impact
            review_issues = discovery.review_issues
        record["impact"] = [item.model_dump() for item in impact]
        record["review_issues"] = [issue.model_dump() for issue in review_issues]
        if review_issues:
            self._log(
                decision_id,
                "propagation_needs_review",
                timestamp,
                issues=record["review_issues"],
            )
            record["processed"] = True
            record["processed_status"] = decision.get("status")
            return []
        self._log(
            decision_id,
            "impact_computed",
            timestamp,
            impact_count=len(impact),
            direct_count=sum(item.kind == "direct" for item in impact),
            indirect_count=sum(item.kind == "indirect" for item in impact),
            closed_count=sum(item.work_status == "Closed" for item in impact),
        )

        created = []
        for recipient_id, items in select_recipients(self.org, decision, impact, self.cfg).items():
            notification_key = notification_id(decision_id, recipient_id, "action")
            if notification_key in self.notifications:
                continue
            notification = {
                "notification_id": notification_key,
                "decision_id": decision_id,
                "recipient_id": recipient_id,
                "kind": "action",
                "work_ids": [item.work_id for item in items],
                "status": "Pending",
                "supersedes_id": None,
                "content": build_content(self.org, decision, recipient_id, items).model_dump(),
                "history": ["Pending"],
                "created_at": timestamp,
                "updated_at": timestamp,
            }
            self.notifications[notification_key] = notification
            created.append(notification)
            self._log(
                decision_id,
                "notification_created",
                timestamp,
                recipient_id=recipient_id,
                notification_id=notification_key,
                kind="action",
                redacted=notification["content"]["redacted"],
            )

        record["processed"] = True
        record["processed_status"] = decision.get("status")
        return created

    def _reverse(self, decision: dict) -> list[dict]:
        decision_id = decision["decision_id"]
        target_id = decision["reverses_id"]
        target = self.decisions.get(target_id)
        target_impact = [ImpactItem(**item) for item in target["impact"]] if target else []
        target_actions = [
            notification for notification in self.notifications.values()
            if notification["decision_id"] == target_id and notification["kind"] == "action"
        ]
        notification_by_id = {item["notification_id"]: item for item in target_actions}
        timestamp = decision.get("timestamp", "")
        plan = plan_reversal(
            target["state"] if target else None,
            target_impact,
            [
                NotifLite(
                    notification_id=item["notification_id"],
                    recipient_id=item["recipient_id"],
                    status=item["status"],
                    work_ids=list(item["work_ids"]),
                    kind=item["kind"],
                )
                for item in target_actions
            ],
            target_is_reversal=bool(target and target["decision"].get("reverses_id")),
        )
        if plan.review_reason:
            self._log(decision_id, "reversal_needs_review", timestamp, reason=plan.review_reason)
            return []

        before_by_id = {}
        for action_notification_id, before, after in plan.status_updates:
            original = notification_by_id[action_notification_id]
            before_by_id[action_notification_id] = before
            original["status"] = after
            original["history"].append(after)
            original["updated_at"] = timestamp

        target["state"] = "Reversed"
        corrections = []
        for recipient_id, items, supersedes_id in plan.corrections:
            correction_id = notification_id(decision_id, recipient_id, "correction")
            if correction_id in self.notifications:
                continue
            original = notification_by_id[supersedes_id]
            correction = {
                "notification_id": correction_id,
                "decision_id": decision_id,
                "recipient_id": recipient_id,
                "kind": "correction",
                "work_ids": list(original["work_ids"]),
                "status": "Pending",
                "supersedes_id": supersedes_id,
                "content": build_content(self.org, decision, recipient_id, items, "correction").model_dump(),
                "history": ["Pending"],
                "created_at": timestamp,
                "updated_at": timestamp,
            }
            self.notifications[correction_id] = correction
            corrections.append(correction)
            self._log(
                decision_id,
                "action_reconciled",
                timestamp,
                original_notification_id=supersedes_id,
                from_status=before_by_id.get(supersedes_id, original["status"]),
                to_status=original["status"],
                recipient_id=recipient_id,
                correction_notification_id=correction_id,
            )
        return corrections

    @staticmethod
    def _decision_order(decision: dict) -> tuple[int, datetime | str, str]:
        raw_timestamp = decision.get("timestamp", "")
        try:
            timestamp = datetime.fromisoformat(str(raw_timestamp).replace("Z", "+00:00"))
            # Workbook timestamps are local IST when they do not include an
            # offset. Normalize both forms before comparing mixed inputs.
            if timestamp.tzinfo is None:
                timestamp = timestamp.replace(tzinfo=timezone(timedelta(hours=5, minutes=30)))
            timestamp = timestamp.astimezone(timezone.utc)
            return 0, timestamp, str(decision.get("decision_id", ""))
        except (TypeError, ValueError):
            return 1, str(raw_timestamp), str(decision.get("decision_id", ""))

    def run_decisions(self, decisions) -> "RippleEngine":
        """Process a caller-selected sequence in timestamp order.

        The caller chooses the sequence and supplies a fresh engine for each
        independent replay or benchmark run. This method has no split knowledge.
        """
        for decision in sorted(list(decisions), key=self._decision_order):
            self.process(decision)
        return self

    def run_all(self) -> "RippleEngine":
        """Backward-compatible full-organization replay."""
        return self.run_decisions(self.org.decisions)
