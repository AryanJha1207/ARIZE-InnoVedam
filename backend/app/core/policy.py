from __future__ import annotations
from dataclasses import dataclass
from ..schemas import ImpactItem
from .models import ItemRef, NotificationContent
from .clearance import CLEARANCE_RANK, can_view
from .b1_ingest import Org
from .actions import build_item_context, load_action_map, render_action_line

SAFE_CONTEXT = "A confidential decision affects the work items listed. Review them with your manager."


@dataclass
class PolicyConfig:
    closed_item_notifies_owner: bool = False
    notify_decider_if_owner: bool = True     # ambiguity A1: literal R3 notifies the decider when they own an open affected item


def select_recipients(org: Org, decision: dict, impact: list[ImpactItem], cfg: PolicyConfig = PolicyConfig()) -> dict[str, list[ImpactItem]]:
    """R3: group eligible affected items by distinct owner, deterministically."""
    by: dict[str, dict[str, ImpactItem]] = {}
    for i in impact:
        if i.work_status == "Closed":
            if not cfg.closed_item_notifies_owner:
                continue
        elif not i.notify_owner:
            continue
        if not cfg.notify_decider_if_owner and i.owner_id == decision["decider_id"]:
            continue
        # Impact discovery is unique by construction. De-duplicate defensively for
        # callers that supply a composed or persisted impact list.
        by.setdefault(i.owner_id, {}).setdefault(i.work_id, i)
    return {
        owner: sorted(items.values(), key=lambda item: (item.depth, item.work_id))
        for owner, items in sorted(by.items())
    }


def render_message(kind: str, redacted: bool, items: list[ItemRef], decision_type: str | None, decider_id: str | None) -> str:
    """Deterministic template (always available; an LLM may polish it later, never replace the facts)."""
    lst = "; ".join(f"{i.work_id} {i.deliverable} (due {i.due_date})" for i in items)
    if kind == "correction":
        head = "A previous decision affecting your work was reversed. Please withdraw or review the earlier instruction"
    else:
        head = "A decision affects your work. Please review and act"
    if redacted:
        return f"{head}. Items: {lst}. {SAFE_CONTEXT}"
    return f"{head} ({decision_type}, decided by {decider_id}). Items: {lst}."


def build_content(org: Org, decision: dict, employee_id: str, items: list[ImpactItem], kind: str = "action") -> NotificationContent:
    emp = org.employees[employee_id]
    permitted_items = []
    for item in items:
        if item.owner_id != employee_id:
            continue
        work = org.work[item.work_id]
        visibility = work.get("visibility")
        # Unknown visibility is restricted by default; never infer permission.
        if visibility in CLEARANCE_RANK and can_view(emp["clearance"], visibility):
            permitted_items.append(item)
    refs = [ItemRef(work_id=i.work_id, deliverable=org.work[i.work_id]["deliverable"], program_id=org.work[i.work_id]["program_id"],
                    due_date=str(org.work[i.work_id]["due_date"])) for i in permitted_items]
    # A restricted work item can make even otherwise-visible decision text
    # unsafe. Redact the decision fields and retain only permitted own items.
    redacted = not can_view(emp["clearance"], decision["visibility"]) or len(permitted_items) != len(items)
    action_rows = load_action_map()
    if kind == "correction":
        audience = "correction"
    elif redacted:
        audience = "redacted"
    else:
        audience = "full"

    lines = [
        render_action_line(
            action_rows,
            deliverable=org.work[i.work_id]["deliverable"],
            decision_type=str(decision.get("decision_type", "Other")),
            audience=audience,
            context=build_item_context(decision, org.work[i.work_id]),
        )["text"]
        for i in permitted_items
    ]
    action_msg = " ".join(lines) if lines else render_message(
        kind, redacted, refs, None if redacted else decision["decision_type"], None if redacted else decision["decider_id"]
    )
    if not redacted:
        return NotificationContent(
            redacted=False,
            your_items=refs,
            decision_type=decision["decision_type"],
            decision_text=decision["decision_text"],
            decider_id=decision["decider_id"],
            message=action_msg,
        )
    return NotificationContent(
        redacted=True,
        your_items=refs,
        safe_context=SAFE_CONTEXT,
        message=f"{action_msg} {SAFE_CONTEXT}".strip() if lines else action_msg,
    )
