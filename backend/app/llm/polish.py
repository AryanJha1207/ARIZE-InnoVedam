"""Optional LLM message polishing with strict post-check and deterministic fallback."""
from __future__ import annotations

import re
from typing import Any

from app.interpret._compat import ItemRef, NotificationContent
from app.llm.adapter import call_llm_text

_ID_RE = re.compile(r"\b([WPEDB]\d{3,4})\b")
_SENSITIVE_TERMS = (
    "budget revision",
    "budget increase",
    "budget cut",
    "budget change",
    "reschedule",
    "postpone",
    "delay",
    "defer",
    "cancel",
    "terminate",
    "suspend",
    "pause",
    "halt",
    "scope change",
    "change scope",
    "reverse",
    "revert",
    "rollback",
)
_SAFE_REPHRASING_WORDS = {
    "a", "an", "the", "your", "you", "we", "they", "it", "its",
    "of", "on", "at", "to", "for", "and", "or", "but", "with",
    "as", "by", "from", "please", "action", "needed", "check", "task",
    "tasks", "review", "manager", "team", "work", "item", "items",
}


def _coerce_content(content: NotificationContent | dict[str, Any]) -> NotificationContent:
    if isinstance(content, NotificationContent):
        return content
    # B1's internal form calls this your_items; its frozen API adapter emits
    # the same safe list under `items` for the B2 notification contract.
    raw_items = content.get("your_items") or content.get("items", [])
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

    source_words = set(re.findall(r"[a-z]+", content.message.lower()))
    safe_words = source_words | _SAFE_REPHRASING_WORDS
    candidate_words = set(re.findall(r"[a-z]+", candidate.lower()))
    if not candidate_words.issubset(safe_words):
        return False
    source_numbers = set(re.findall(r"\b\d+\b", content.message))
    candidate_numbers = set(re.findall(r"\b\d+\b", candidate))
    if not candidate_numbers.issubset(source_numbers):
        return False

    expected_work_ids = {item.work_id for item in content.your_items}
    if expected_work_ids:
        candidate_work_ids = set(re.findall(r"\bW\d{3,4}\b", candidate))
        # A polished notice must retain the recipient's complete work scope.
        if candidate_work_ids != expected_work_ids:
            return False

    if content.redacted:
        lower_cand = candidate.lower()
        lower_orig = content.message.lower()
        for term in _SENSITIVE_TERMS:
            if re.search(rf"\b{re.escape(term)}\b", lower_cand) and not re.search(
                rf"\b{re.escape(term)}\b", lower_orig
            ):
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
