"""Optional LLM message polishing with strict post-check and deterministic fallback."""
from __future__ import annotations

import re
from typing import Any

from app.interpret._compat import ItemRef, NotificationContent
from app.llm.adapter import call_llm_text

_ID_RE = re.compile(r"\b([WPEDB]\d{3,4})\b")
_SENSITIVE_TERMS = (
    "budget revision",
    "reschedule",
    "cancel",
    "suspend",
    "scope change",
)


def _coerce_content(content: NotificationContent | dict[str, Any]) -> NotificationContent:
    if isinstance(content, NotificationContent):
        return content
    raw_items = content.get("your_items", [])
    items = [
        i if isinstance(i, ItemRef) else ItemRef(**i)
        for i in raw_items
    ]
    return NotificationContent(
        redacted=bool(content.get("redacted", False)),
        your_items=items,
        decision_type=content.get("decision_type"),
        decision_text=content.get("decision_text"),
        decider_id=content.get("decider_id"),
        safe_context=content.get("safe_context"),
        message=str(content.get("message") or content.get("safe_context") or ""),
    )


def _passes_postcheck(candidate: str, content: NotificationContent) -> bool:
    if not candidate or not candidate.strip():
        return False

    allowed_ids = set(_ID_RE.findall(content.message))
    for item in content.your_items:
        allowed_ids.add(item.work_id)
        allowed_ids.add(item.program_id)

    found_ids = set(_ID_RE.findall(candidate))
    if not found_ids.issubset(allowed_ids):
        return False

    if content.redacted:
        lower_cand = candidate.lower()
        lower_orig = content.message.lower()
        for term in _SENSITIVE_TERMS:
            if term in lower_cand and term not in lower_orig:
                return False

    return True


def polish_message(content: NotificationContent | dict[str, Any]) -> str:
    """Reword an already-redacted NotificationContent for clarity; never leaks or raises."""
    coerced = _coerce_content(content)
    if not coerced.message:
        return ""
    prompt = (
        "Rewrite the following workplace action notification to be clear and concise. "
        "Do NOT add any new IDs, names, or facts not present in the input.\n\n"
        f"Input: {coerced.message}"
    )
    candidate = call_llm_text(prompt)
    if candidate and _passes_postcheck(candidate, coerced):
        return candidate
    return coerced.message
