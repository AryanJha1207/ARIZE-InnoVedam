"""Pure deterministic jury batch normalization, execution, scoring, and CSV export."""
from __future__ import annotations

import csv
import io
import math
from datetime import datetime
from typing import Any, Callable

_STATUS_MAP = {
    "approved": "Approved",
    "draft": "Draft",
    "reversed": "Reversed",
    "revised": "Revised",
}


def _clean_val(val: Any) -> str | None:
    if val is None:
        return None
    if isinstance(val, float) and math.isnan(val):
        return None
    text = str(val).strip()
    if not text or text.lower() in {"nan", "none", "null"}:
        return None
    return text


def _parse_sort_ts(ts: str | None) -> tuple[int, str]:
    if not ts:
        return (1, "")
    normalized = ts.replace(" ", "T", 1) if " " in ts and "T" not in ts else ts
    try:
        dt = datetime.fromisoformat(normalized)
        return (0, dt.isoformat())
    except ValueError:
        return (1, ts)


def normalize_rows(
    rows: list[dict[str, Any]],
    known_ids: set[str] | tuple[str, ...] | list[str] = (),
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Normalize jury decision rows, emit error/warning issues, and sort deterministically."""
    seen_ids: set[str] = set(known_ids)
    batch_ids: set[str] = set()
    normalized: list[dict[str, Any]] = []
    issues: list[dict[str, Any]] = []

    for idx, raw in enumerate(rows, start=1):
        did = _clean_val(raw.get("decision_id"))
        if not did:
            issues.append(
                {
                    "severity": "error",
                    "code": "missing_decision_id",
                    "message": f"Row {idx}: missing decision_id",
                    "ref": None,
                }
            )
            continue

        if did in seen_ids or did in batch_ids:
            issues.append(
                {
                    "severity": "warning",
                    "code": "duplicate_decision_id",
                    "message": f"Row {idx}: duplicate decision_id '{did}' skipped",
                    "ref": did,
                }
            )
            continue

        raw_status = _clean_val(raw.get("status")) or "Draft"
        status = _STATUS_MAP.get(raw_status.lower())
        if status is None:
            issues.append(
                {
                    "severity": "warning",
                    "code": "unknown_status",
                    "message": f"Row {idx} ({did}): unknown status '{raw_status}', treated as Draft",
                    "ref": did,
                }
            )
            status = "Draft"

        ts = _clean_val(raw.get("timestamp"))
        reverses_id = _clean_val(raw.get("reverses_id"))
        if reverses_id and reverses_id not in seen_ids and reverses_id not in batch_ids:
            issues.append(
                {
                    "severity": "warning",
                    "code": "unknown_reversal_target",
                    "message": f"Row {idx} ({did}): reversal target '{reverses_id}' not seen yet",
                    "ref": did,
                }
            )

        batch_ids.add(did)
        normalized.append(
            {
                "decision_id": did,
                "timestamp": ts or "",
                "program_id": _clean_val(raw.get("program_id")),
                "root_work_id": _clean_val(raw.get("root_work_id")),
                "decider_id": _clean_val(raw.get("decider_id")),
                "decision_type": _clean_val(raw.get("decision_type")) or "Other",
                "status": status,
                "visibility": _clean_val(raw.get("visibility")) or "Internal",
                "reverses_id": reverses_id,
                "decision_text": _clean_val(raw.get("decision_text")) or "",
            }
        )

    normalized.sort(key=lambda r: (_parse_sort_ts(r["timestamp"]), r["decision_id"]))
    return normalized, issues


def run_batch(
    rows: list[dict[str, Any]],
    process_fn: Callable[[dict[str, Any]], dict[str, Any]],
    hold_fn: Callable[[dict[str, Any]], None] | None = None,
) -> list[dict[str, Any]]:
    """Run normalized rows sequentially; only Approved calls process_fn, Draft returns empty."""
    results: list[dict[str, Any]] = []
    for row in rows:
        did = row["decision_id"]
        status = row.get("status", "Draft")
        try:
            if status == "Approved":
                out = process_fn(row)
                results.append(
                    {
                        "decision_id": did,
                        "status": status,
                        "affected_work": sorted(set(out.get("affected_work", []))),
                        "recipients": sorted(set(out.get("recipients", []))),
                        "notifications": list(out.get("notifications", [])),
                        "error": None,
                    }
                )
            else:
                if hold_fn is not None and status == "Draft":
                    hold_fn(row)
                results.append(
                    {
                        "decision_id": did,
                        "status": status,
                        "affected_work": [],
                        "recipients": [],
                        "notifications": [],
                        "error": None,
                    }
                )
        except Exception as exc:
            results.append(
                {
                    "decision_id": did,
                    "status": status,
                    "affected_work": [],
                    "recipients": [],
                    "notifications": [],
                    "error": str(exc),
                }
            )
    return results


def set_f1(pred: set[str] | list[str], truth: set[str] | list[str]) -> float:
    """Compute F1 between two sets; both empty counts as 1.0."""
    p_set = set(pred)
    t_set = set(truth)
    if not p_set and not t_set:
        return 1.0
    if not p_set or not t_set:
        return 0.0
    tp = len(p_set & t_set)
    precision = tp / len(p_set)
    recall = tp / len(t_set)
    if precision + recall == 0:
        return 0.0
    return round((2 * precision * recall) / (precision + recall), 4)


def score_against_key(
    results: list[dict[str, Any]],
    key: dict[str, dict[str, Any]],
) -> dict[str, Any]:
    """Score jury batch results against an expected key dict keyed by decision_id."""
    work_f1s: list[float] = []
    rec_f1s: list[float] = []
    per_decision: dict[str, dict[str, float]] = {}

    for res in results:
        did = res["decision_id"]
        if did not in key:
            continue
        exp = key[did]
        wf1 = set_f1(res.get("affected_work", []), exp.get("affected_work", []))
        rf1 = set_f1(res.get("recipients", []), exp.get("recipients", []))
        work_f1s.append(wf1)
        rec_f1s.append(rf1)
        per_decision[did] = {"affected_work_f1": wf1, "recipients_f1": rf1}

    n = len(work_f1s) or 1
    return {
        "decisions_scored": len(work_f1s),
        "affected_work_f1": round(sum(work_f1s) / n, 4),
        "recipients_f1": round(sum(rec_f1s) / n, 4),
        "per_decision": per_decision,
    }


def to_csv(results: list[dict[str, Any]]) -> str:
    """Serialize jury batch results to deterministic CSV."""
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "decision_id",
            "status",
            "affected_work",
            "recipients",
            "notification_statuses",
            "redacted_flags",
            "error",
        ]
    )
    for r in results:
        notifs = r.get("notifications", [])
        statuses = ";".join(
            f"{n.get('recipient_id')}:{n.get('status')}" for n in notifs
        )
        redacted = ";".join(
            f"{n.get('recipient_id')}:{bool(n.get('redacted', n.get('content', {}).get('redacted', False)))}"
            for n in notifs
        )
        writer.writerow(
            [
                r.get("decision_id", ""),
                r.get("status", ""),
                ";".join(r.get("affected_work", [])),
                ";".join(r.get("recipients", [])),
                statuses,
                redacted,
                r.get("error") or "",
            ]
        )
    return buf.getvalue()
