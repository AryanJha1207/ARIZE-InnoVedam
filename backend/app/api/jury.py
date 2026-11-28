"""Jury batch runner endpoint: POST /api/jury/run (additive, never wipes existing state)."""
from __future__ import annotations

import sqlite3
from typing import Any

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app import repo
from app.core.jury import normalize_rows, run_batch, score_against_key, to_csv
from app.db import get_db, tx
from app.schemas import Employee
from app.services import pipeline, reversal
from app.services.auth import require_user

router = APIRouter(prefix="/api")


class JuryRunRequest(BaseModel):
    rows: list[dict[str, Any]]
    key: dict[str, dict[str, Any]] | None = None


@router.post("/jury/run")
def run_jury_batch(
    req: JuryRunRequest,
    db: sqlite3.Connection = Depends(get_db),
    viewer: Employee = Depends(require_user),
) -> dict[str, Any]:
    existing_ids = {d["decision_id"] for d in repo.list_decisions(db)}
    normalized, issues = normalize_rows(req.rows, known_ids=existing_ids)

    def _ensure_decision_row(row: dict[str, Any]) -> dict[str, Any]:
        did = row["decision_id"]
        existing = repo.get_decision(db, did)
        if existing is None:
            repo.insert_decision(
                db,
                decision_id=did,
                timestamp=row["timestamp"] or repo.now_iso(),
                program_id=row["program_id"] or "",
                root_work_id=row["root_work_id"] or "",
                decider_id=row["decider_id"] or viewer.employee_id,
                decision_type=row["decision_type"],
                status=row["status"],
                visibility=row["visibility"],
                decision_text=row["decision_text"],
                reverses_id=row["reverses_id"],
                processed=0,
                source="jury",
            )
            existing = repo.get_decision(db, did)
        return existing

    def _process_fn(row: dict[str, Any]) -> dict[str, Any]:
        with tx(db):
            dec = _ensure_decision_row(row)
            if dec.get("decision_type") == "Reverse" and dec.get("reverses_id"):
                reversal.apply_reversal(db, dec, actor=viewer.employee_id)
            else:
                pipeline.run_impact_pipeline(db, dec, actor=viewer.employee_id)

        impacts = repo.load_impact(db, row["decision_id"])
        notifs = repo.list_notifications(db, decision_id=row["decision_id"])
        recipients = sorted({n["recipient_id"] for n in notifs})
        return {
            "affected_work": [i.work_id for i in impacts],
            "recipients": recipients,
            "notifications": [
                {
                    "notification_id": n["notification_id"],
                    "recipient_id": n["recipient_id"],
                    "kind": n["kind"],
                    "status": n["status"],
                    "redacted": bool(n.get("content", {}).get("redacted", False)),
                }
                for n in notifs
            ],
        }

    def _hold_fn(row: dict[str, Any]) -> None:
        with tx(db):
            _ensure_decision_row(row)
            repo.append_audit(
                db,
                row["decision_id"],
                "held_no_action",
                viewer.employee_id,
                {"status": "Draft"},
            )

    results = run_batch(normalized, process_fn=_process_fn, hold_fn=_hold_fn)
    payload: dict[str, Any] = {
        "results": results,
        "issues": issues,
        "csv": to_csv(results),
    }
    if req.key is not None:
        payload["score"] = score_against_key(results, req.key)
    return payload
