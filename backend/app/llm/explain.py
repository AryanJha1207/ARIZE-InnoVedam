"""Plain-language explanation builder over viewer-permitted DecisionDetail."""
from __future__ import annotations

import re

from app.interpret._compat import DecisionDetail, ExplainResponse
from app.llm.adapter import call_llm_text


def _template_explanation(detail: DecisionDetail) -> str:
    is_restricted = (
        detail.decision_text == "Confidential decision"
        or detail.decider_id == "REDACTED"
    )

    open_count = sum(1 for i in detail.impacts if i.notify_owner)
    closed_count = sum(1 for i in detail.impacts if not i.notify_owner)

    if is_restricted:
        items_desc = ", ".join(i.work_id for i in detail.impacts) or "none visible"
        return (
            f"Decision {detail.decision_id} ({detail.status}) is confidential. "
            f"Your visible affected work items: {items_desc}."
        )

    return (
        f"Decision {detail.decision_id} ({detail.decision_type}, {detail.status}) on {detail.root_work_id} "
        f"in {detail.program_id} affects {len(detail.impacts)} work item(s) "
        f"({open_count} open notified, {closed_count} closed traversed) "
        f"across {len(detail.recipients)} recipient(s), with {len(detail.excluded)} excluded item(s)."
    )


def explain_impact_with_source(detail: DecisionDetail) -> ExplainResponse:
    """Build plain-language explanation matching B2's ExplainResponse schema."""
    fallback = _template_explanation(detail)
    prompt = (
        "Summarize this decision impact in 2-3 clear sentences using ONLY the facts below. "
        "Do not invent any IDs or details.\n\n"
        f"{fallback}"
    )
    # A restricted result intentionally omits source facts. Keep its summary
    # deterministic so a model cannot infer or restore the hidden details.
    is_restricted = (
        detail.decision_text == "Confidential decision"
        or detail.decider_id == "REDACTED"
        or detail.root_work_id == "REDACTED"
    )
    llm_text = None if is_restricted else call_llm_text(prompt)
    safe_ids = set(re.findall(r"\b[WPEDB]\d{3,4}\b", fallback))
    candidate_ids = set(re.findall(r"\b[WPEDB]\d{3,4}\b", llm_text or ""))
    source_words = set(re.findall(r"[a-z]+", fallback.lower()))
    source_numbers = set(re.findall(r"\b\d+\b", fallback))
    neutral_words = {
        "a", "an", "the", "your", "you", "of", "on", "at", "to", "for",
        "and", "or", "with", "from", "this", "that", "is", "are", "was",
        "were", "has", "have", "had", "item", "items", "affect", "affects",
        "affected", "decision", "visible", "work", "across", "includes",
    }
    candidate_words = set(re.findall(r"[a-z]+", (llm_text or "").lower()))
    candidate_numbers = set(re.findall(r"\b\d+\b", llm_text or ""))
    supported = candidate_ids.issubset(safe_ids) and candidate_words.issubset(
        source_words | neutral_words
    ) and candidate_numbers.issubset(source_numbers)
    summary = llm_text if llm_text and supported else fallback
    return ExplainResponse(
        decision_id=detail.decision_id,
        summary=summary,
        affected_items_count=len(detail.impacts),
        recipients_count=len(detail.recipients),
        reasons=[i.reason for i in detail.impacts],
    )


def explain_impact(detail: DecisionDetail) -> str:
    """Frozen signature returning plain-language explanation string."""
    return explain_impact_with_source(detail).summary
