"""
Deterministic core engine for Ripple Intelligence.

RippleEngine implements: impact discovery (R2), recipient selection (R3),
redaction (R4), lifecycle (R1), reversal (R5), and audit logging.
"""
from __future__ import annotations

import hashlib
import json
from collections import deque
from dataclasses import dataclass, field
from typing import Literal

from app.core.ingest import Org
from app.schemas import AuditEvent, ImpactItem, Notification


CLEARANCE_RANK = {"Internal": 0, "Confidential": 1}


@dataclass
class RippleEngine:
    """Stateful engine that processes decisions in order."""

    org: Org
    notifications: list[Notification] = field(default_factory=list)
    audit: list[AuditEvent] = field(default_factory=list)
    # decision_id -> list[ImpactItem]
    impacts: dict[str, list[ImpactItem]] = field(default_factory=dict)
    # notification_id -> Notification (for reversal lookup)
    _notif_by_id: dict[str, Notification] = field(default_factory=dict)
    # idempotency_key -> Notification
    _notif_by_key: dict[str, Notification] = field(default_factory=dict)
    # decision_id -> list[notification_id]
    _notifs_by_decision: dict[str, list[str]] = field(default_factory=dict)
    _next_notif_id: int = 1

    # ---- public API ----

    def run_all(self) -> "RippleEngine":
        """Process all decisions in timestamp order."""
        sorted_decisions = sorted(self.org.decisions, key=lambda d: d.timestamp)
        for decision in sorted_decisions:
            self.process_decision(decision.decision_id)
        return self

    def process_decision(self, decision_id: str) -> None:
        d = self.org.decisions_by_id.get(decision_id)
        if d is None:
            raise ValueError(f"Unknown decision {decision_id}")

        self._audit(d.decision_id, "decision_received", d.decider_id, {"status": d.status})

        if d.status == "Draft":
            self._audit(d.decision_id, "held_no_action", d.decider_id, {"reason": "draft"})
            return

        # R1: only Approved decisions trigger actions
        assert d.status == "Approved"

        # Impact discovery (R2)
        impact_items = self._discover_impact(d.decision_id)
        self.impacts[d.decision_id] = impact_items
        self._audit(d.decision_id, "impact_computed", d.decider_id,
                    {"count": len(impact_items)})

        # Handle reversal (R5) if applicable
        if d.reverses_id:
            self._handle_reversal(d)

        # Recipient selection (R3) and notifications
        recipients = self._select_recipients(impact_items)
        for recipient_id, work_ids in recipients.items():
            redacted = not self._clearance_allows(recipient_id, d.visibility)
            content = self._build_content(d, work_ids, redacted)
            kind: Literal["action", "correction"] = "correction" if d.reverses_id else "action"
            self._create_notification(d.decision_id, recipient_id, kind, work_ids, redacted, content)

    # ---- impact discovery (R2) ----

    def _discover_impact(self, decision_id: str) -> list[ImpactItem]:
        d = self.org.decisions_by_id[decision_id]
        root_id = d.root_work_id
        root_work = self.org.work_items_by_id.get(root_id)
        if root_work is None:
            raise ValueError(f"Unknown root work item {root_id}")

        items: list[ImpactItem] = []
        visited: set[str] = set()
        # BFS from root
        queue: deque[tuple[str, int, str | None, list[str]]] = deque()
        queue.append((root_id, 0, None, [root_id]))
        visited.add(root_id)

        while queue:
            wid, depth, via, path = queue.popleft()
            work = self.org.work_items_by_id.get(wid)
            if work is None:
                continue

            if depth == 0:
                kind: Literal["root", "direct", "indirect"] = "root"
            elif depth == 1:
                kind = "direct"
            else:
                kind = "indirect"

            # R3: notify only if status is Open
            notify = work.status == "Open"
            reason = " -> ".join(path) if depth > 0 else "root"

            items.append(ImpactItem(
                work_id=wid,
                depth=depth,
                kind=kind,
                via_work_id=via,
                path=path,
                owner_id=work.owner_id,
                work_status=work.status,
                notify_owner=notify,
                reason=reason,
            ))

            # Traverse downstream dependents
            for dep_wid in self.org.graph.get(wid, []):
                if dep_wid not in visited:
                    visited.add(dep_wid)
                    queue.append((dep_wid, depth + 1, wid, path + [dep_wid]))

        return items

    # ---- recipient selection (R3) ----

    def _select_recipients(self, impact_items: list[ImpactItem]) -> dict[str, list[str]]:
        """Return {recipient_id: [work_ids]} for open items only."""
        recipients: dict[str, list[str]] = {}
        for item in impact_items:
            if item.notify_owner:
                recipients.setdefault(item.owner_id, []).append(item.work_id)
        return recipients

    # ---- redaction (R4) ----

    def _clearance_allows(self, employee_id: str, visibility: str) -> bool:
        emp = self.org.employees_by_id.get(employee_id)
        if emp is None:
            return False
        return CLEARANCE_RANK.get(emp.clearance, 0) >= CLEARANCE_RANK.get(visibility, 0)

    def _build_content(self, decision, work_ids: list[str], redacted: bool) -> dict:
        if redacted:
            items_info = []
            for wid in work_ids:
                w = self.org.work_items_by_id.get(wid)
                if w:
                    items_info.append({
                        "work_id": w.work_id,
                        "deliverable": w.deliverable,
                        "program_id": w.program_id,
                        "due_date": w.due_date,
                    })
            return {
                "redacted": True,
                "items": items_info,
                "safe_context": "A confidential decision affects the work items listed. Review them with your manager.",
            }
        else:
            return {
                "redacted": False,
                "decision_type": decision.decision_type,
                "decision_text": decision.decision_text,
                "decider_id": decision.decider_id,
                "work_ids": work_ids,
            }

    # ---- notifications ----

    def _create_notification(self, decision_id, recipient_id, kind, work_ids, redacted, content,
                             supersedes_id=None) -> Notification | None:
        idem_key = hashlib.sha256(
            f"{decision_id}|{recipient_id}|{kind}".encode()
        ).hexdigest()

        # Idempotency check
        if idem_key in self._notif_by_key:
            return None

        nid = f"N{self._next_notif_id:04d}"
        self._next_notif_id += 1

        notif = Notification(
            notification_id=nid,
            idempotency_key=idem_key,
            decision_id=decision_id,
            recipient_id=recipient_id,
            kind=kind,
            work_ids=work_ids,
            redacted=redacted,
            content=content,
            status="Pending",
            supersedes_id=supersedes_id,
        )
        self.notifications.append(notif)
        self._notif_by_id[nid] = notif
        self._notif_by_key[idem_key] = notif
        self._notifs_by_decision.setdefault(decision_id, []).append(nid)
        self._audit(decision_id, "notification_created", "system",
                    {"recipient": recipient_id, "redacted": redacted, "kind": kind})
        return notif

    # ---- reversal (R5) ----

    def _handle_reversal(self, reversal_decision) -> None:
        target_id = reversal_decision.reverses_id
        target = self.org.decisions_by_id.get(target_id)
        if target is None or target.status != "Approved":
            self._audit(reversal_decision.decision_id, "reversal_needs_review", "system",
                        {"reason": f"Target {target_id} not found or not approved"})
            return

        # Withdraw/review original notifications
        for nid in self._notifs_by_decision.get(target_id, []):
            notif = self._notif_by_id[nid]
            if notif.status == "Pending":
                notif = notif.model_copy(update={"status": "Withdrawn"})
                self._notif_by_id[nid] = notif
                # Update in list
                for i, n in enumerate(self.notifications):
                    if n.notification_id == nid:
                        self.notifications[i] = notif
                        break
                self._audit(reversal_decision.decision_id, "action_reconciled", "system",
                            {"notification": nid, "from": "Pending", "to": "Withdrawn"})
            elif notif.status in ("Acknowledged", "InProgress", "Completed"):
                new_status = "ReviewRequired"
                notif = notif.model_copy(update={"status": new_status})
                self._notif_by_id[nid] = notif
                for i, n in enumerate(self.notifications):
                    if n.notification_id == nid:
                        self.notifications[i] = notif
                        break
                self._audit(reversal_decision.decision_id, "action_reconciled", "system",
                            {"notification": nid, "from": notif.status, "to": new_status})

    # ---- audit ----

    def _audit(self, decision_id: str, event: str, actor: str, detail: dict) -> None:
        self.audit.append(AuditEvent(
            decision_id=decision_id,
            event=event,
            actor=actor,
            detail=detail,
        ))

    # ---- action transitions ----

    def transition_notification(self, notification_id: str, to_status: str, actor_id: str) -> None:
        """Transition a notification status (for testing reversal-after-action scenarios)."""
        notif = self._notif_by_id.get(notification_id)
        if notif is None:
            raise ValueError(f"Unknown notification {notification_id}")

        VALID_TRANSITIONS = {
            "Pending": {"Acknowledged", "Withdrawn", "ReviewRequired"},
            "Acknowledged": {"InProgress", "Withdrawn", "ReviewRequired"},
            "InProgress": {"Completed", "Withdrawn", "ReviewRequired", "Blocked"},
            "Completed": {"Blocked"},
        }

        allowed = VALID_TRANSITIONS.get(notif.status, set())
        if to_status not in allowed:
            raise ValueError(f"Invalid transition {notif.status} -> {to_status}")

        old = notif.status
        notif = notif.model_copy(update={"status": to_status})
        self._notif_by_id[notification_id] = notif
        for i, n in enumerate(self.notifications):
            if n.notification_id == notification_id:
                self.notifications[i] = notif
                break
        self._audit(notif.decision_id, "status_changed", actor_id,
                    {"notification": notification_id, "from": old, "to": to_status})
