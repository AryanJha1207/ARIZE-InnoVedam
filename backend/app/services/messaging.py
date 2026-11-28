"""Message rendering and optional LLM polishing with strict confidentiality guards."""
from __future__ import annotations

import os
from typing import Any


def finalize_message(content: dict[str, Any], redacted_facts_guard: list[str]) -> str:
    """Deterministic message from content; optionally reworded by llm.polish.polish_message
    only when LLM_ENABLED=1. Any exception, or a polished text containing a forbidden token, -> deterministic text."""
    if content.get("message"):
        # B1 has already produced a deterministic, visibility-safe message.
        deterministic = str(content["message"])
    elif content.get("redacted"):
        deterministic = content.get(
            "safe_context",
            "A confidential decision affects the work items listed. Review them with your manager.",
        )
    else:
        d_type = content.get("decision_type", "Decision")
        wids = content.get("work_ids", [])
        wids_str = ", ".join(wids) if wids else "your tasks"
        deterministic = f"{d_type} affecting work items: {wids_str}."

    if os.getenv("LLM_ENABLED") == "1":
        try:
            from app.llm.polish import polish_message
            polished = polish_message(content)
            if polished and isinstance(polished, str):
                for token in redacted_facts_guard:
                    if token and token.strip() and token.lower() in polished.lower():
                        return deterministic
                return polished
        except Exception:
            pass

    return deterministic
