"""Action-text lookup table, placeholder safety, and confidentiality linting."""
from __future__ import annotations

import csv
import hashlib
import re
from pathlib import Path
from typing import Any

from .config.settings import FORBIDDEN_TERMS, FULL_PLACEHOLDERS, SAFE_PLACEHOLDERS
from .priority import add_working_days, parse_slip

DEFAULT_ACTION_MAP_PATH = Path(__file__).resolve().parent / "config" / "action_map.csv"
VALID_AUDIENCES = frozenset({"full", "redacted", "correction"})

_PLACEHOLDER_RE = re.compile(r"\{([a-zA-Z0-9_]+)\}")
_AMOUNT_RE = re.compile(
    r"(?:[$€£¥₹]|\b\d+(?:\.\d+)?\s*(?:k|m|lakh|lakhs|crore|crores|%)\b)",
    re.IGNORECASE,
)


def load_action_map(path: Path | str | None = None) -> list[dict[str, str]]:
    """Load action_map.csv deterministically (tolerant of quoted fields)."""
    target = Path(path) if path is not None else DEFAULT_ACTION_MAP_PATH
    rows: list[dict[str, str]] = []
    with target.open("r", encoding="utf-8", newline="") as fh:
        reader = csv.DictReader(fh)
        for raw in reader:
            rows.append(
                {
                    "deliverable": (raw.get("deliverable") or "").strip(),
                    "decision_type": (raw.get("decision_type") or "").strip(),
                    "audience": (raw.get("audience") or "").strip(),
                    "action_text": (raw.get("action_text") or "").strip(),
                }
            )
    return rows


def table_hash(rows: list[dict[str, str]]) -> str:
    """Return first 16 hex chars of sha256 over sorted action-map rows."""
    normalized = sorted(
        (r["deliverable"], r["decision_type"], r["audience"], r["action_text"])
        for r in rows
    )
    payload = "\n".join("|".join(row) for row in normalized).encode("utf-8")
    return hashlib.sha256(payload).hexdigest()[:16]


def lint_rows(rows: list[dict[str, str]]) -> list[str]:
    """Validate action-map rows against confidentiality and completeness rules."""
    problems: list[str] = []
    seen_keys: set[tuple[str, str, str]] = set()
    defaults_present: set[str] = set()

    for idx, row in enumerate(rows, start=1):
        deliv = row.get("deliverable", "")
        dtype = row.get("decision_type", "")
        aud = row.get("audience", "")
        text = row.get("action_text", "")

        if aud not in VALID_AUDIENCES:
            problems.append(f"Row {idx}: unknown audience '{aud}'")
            continue

        key = (deliv, dtype, aud)
        if key in seen_keys:
            problems.append(f"Row {idx}: duplicate key {key}")
        seen_keys.add(key)

        if deliv == "*" and dtype == "*":
            defaults_present.add(aud)

        allowed = FULL_PLACEHOLDERS if aud == "full" else SAFE_PLACEHOLDERS
        placeholders = set(_PLACEHOLDER_RE.findall(text))
        disallowed = placeholders - allowed
        if disallowed:
            problems.append(
                f"Row {idx} ({aud}): disallowed placeholder(s) {sorted(disallowed)}"
            )

        if aud in ("redacted", "correction"):
            if dtype != "*":
                problems.append(
                    f"Row {idx} ({aud}): decision_type must be '*', got '{dtype}'"
                )

            stripped = _PLACEHOLDER_RE.sub(" ", text)
            for term in FORBIDDEN_TERMS:
                if re.search(rf"\b{re.escape(term)}\b", stripped, re.IGNORECASE):
                    problems.append(
                        f"Row {idx} ({aud}): forbidden term '{term}' in '{text}'"
                    )
            if _AMOUNT_RE.search(stripped):
                problems.append(
                    f"Row {idx} ({aud}): amount/currency pattern in '{text}'"
                )

    for aud in sorted(VALID_AUDIENCES):
        if aud not in defaults_present:
            problems.append(f"Missing (*, *, {aud}) default row")

    return problems


def coverage_gaps(
    rows: list[dict[str, str]],
    deliverables: list[str] | set[str],
) -> list[dict[str, str]]:
    """Return (deliverable, audience) pairs that still fall back to (*, *)."""
    explicit = {
        (r["deliverable"], r["audience"])
        for r in rows
        if r["deliverable"] != "*"
    }
    gaps: list[dict[str, str]] = []
    for deliv in sorted(set(deliverables)):
        for aud in ("full", "redacted"):
            if (deliv, aud) not in explicit:
                gaps.append({"deliverable": deliv, "audience": aud})
    return gaps


def _lookup_row(
    rows: list[dict[str, str]],
    deliverable: str,
    decision_type: str,
    audience: str,
) -> tuple[dict[str, str], int]:
    """Return (matching_row, specificity_level) where 1=exact .. 4=(*, *)."""
    by_key = {
        (r["deliverable"], r["decision_type"], r["audience"]): r
        for r in rows
    }
    candidates = [
        (1, (deliverable, decision_type, audience)),
        (2, (deliverable, "*", audience)),
        (3, ("*", decision_type, audience)),
        (4, ("*", "*", audience)),
    ]
    for level, key in candidates:
        if key in by_key:
            return by_key[key], level
    raise KeyError(f"No default (*, *, {audience}) row in action_map")


def render_action_line(
    rows: list[dict[str, str]],
    *,
    deliverable: str,
    decision_type: str,
    audience: str,
    context: dict[str, Any],
) -> dict[str, Any]:
    """Lookup and safely render one action line."""
    t_hash = table_hash(rows)
    effective_dtype = "*" if audience in ("redacted", "correction") else decision_type
    row, level = _lookup_row(rows, deliverable, effective_dtype, audience)

    allowed = FULL_PLACEHOLDERS if audience == "full" else SAFE_PLACEHOLDERS
    placeholders = set(_PLACEHOLDER_RE.findall(row["action_text"]))
    if not placeholders.issubset(allowed):
        row, level = _lookup_row(rows, "*", "*", audience)

    safe_ctx = {k: v for k, v in context.items() if k in allowed}
    rendered = row["action_text"].format(**safe_ctx)
    return {
        "text": rendered,
        "level": level,
        "default_used": level == 4,
        "table_hash": t_hash,
    }


def build_item_context(decision: Any, work_item: Any) -> dict[str, Any]:
    """Build full rendering context for a single work item."""
    if isinstance(decision, dict):
        d_text = decision.get("decision_text")
        prog_id = decision.get("program_id", "")
    else:
        d_text = getattr(decision, "decision_text", None)
        prog_id = getattr(decision, "program_id", "")

    if isinstance(work_item, dict):
        wid = work_item["work_id"]
        deliv = work_item["deliverable"]
        due = str(work_item["due_date"])
        prog_id = work_item.get("program_id", prog_id)
    else:
        wid = work_item.work_id
        deliv = work_item.deliverable
        due = str(work_item.due_date)
        prog_id = getattr(work_item, "program_id", prog_id)

    slip = parse_slip(d_text)
    if slip is not None:
        shift_text = f"by up to {slip} working days"
        try:
            new_due_date = add_working_days(due, slip).isoformat()
        except ValueError:
            new_due_date = "TBD"
    else:
        shift_text = "(new date to be confirmed)"
        new_due_date = "TBD"

    return {
        "work_id": wid,
        "deliverable": deliv,
        "due_date": due,
        "program_id": prog_id,
        "shift_text": shift_text,
        "new_due_date": new_due_date,
    }
