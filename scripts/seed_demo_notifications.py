#!/usr/bin/env python3
"""Reliable local Python fallback to seed/verify Cross-Team Delivery Change demo notifications.

Supports:
  1. Live SQLite / Backend mode (uses backend/app services & repositories, never raw SQL notification inserts).
  2. Mock / Browser Bridge mode (writes data/demo_fallback_state.json and optionally serves HTTP bridge).

Usage:
  python3 scripts/seed_demo_notifications.py
  python3 scripts/seed_demo_notifications.py --serve-bridge
"""
from __future__ import annotations

import argparse
import json
import sqlite3
import sys
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
BACKEND_DIR = ROOT_DIR / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.services.demo_config import (  # noqa: E402
    DEMO_DEPENDENCIES,
    DEMO_PROGRAM_ID,
    DEMO_ROOT_WORK_ID,
    DEMO_SCENARIO,
    DEMO_WHITELIST_IDS,
    DEMO_WHITELIST_SET,
    DEMO_WORK_ITEMS,
    ensure_demo_subgraph,
)

FALLBACK_STATE_PATH = ROOT_DIR / "data" / "demo_fallback_state.json"
EMPLOYEES_FIXTURE_PATH = ROOT_DIR / "contracts" / "fixtures" / "employees.json"
DB_PATH = ROOT_DIR / "ripple.db"


def _now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _validate_whitelist_employees() -> dict[str, dict]:
    if not EMPLOYEES_FIXTURE_PATH.exists():
        raise RuntimeError(f"Employee fixture missing at {EMPLOYEES_FIXTURE_PATH}")
    all_emps = json.loads(EMPLOYEES_FIXTURE_PATH.read_text(encoding="utf-8"))
    by_id = {e["employee_id"]: e for e in all_emps}
    missing = [eid for eid in DEMO_WHITELIST_IDS if eid not in by_id]
    if missing:
        raise RuntimeError(f"Missing whitelisted demo accounts: {missing}")
    return {eid: by_id[eid] for eid in DEMO_WHITELIST_IDS}


def _seed_sqlite_via_backend() -> dict:
    """Seed P-DEMO decision & notifications using real backend services (idempotent)."""
    from app import db, repo  # noqa: WPS433
    from app.schemas import CreateDecisionRequest  # noqa: WPS433
    from app.services import auth, decisions, lifecycle  # noqa: WPS433

    conn = db.connect(str(DB_PATH))
    try:
        db.init_db(conn)
        if not repo.list_employees(conn):
            from app.services.importer import import_workbook
            import_workbook(conn, None)
        ensure_demo_subgraph(conn)
        auth.set_directory(lambda eid: repo.get_employee(conn, eid))

        decider = repo.get_employee(conn, DEMO_SCENARIO["decider_id"])
        if decider is None:
            raise RuntimeError(f"Decider {DEMO_SCENARIO['decider_id']} not found in SQLite")

        existing = conn.execute(
            "SELECT decision_id, status, processed FROM decisions WHERE program_id = ? AND root_work_id = ? ORDER BY timestamp DESC LIMIT 1",
            (DEMO_PROGRAM_ID, DEMO_ROOT_WORK_ID),
        ).fetchone()

        created_new = False
        if existing:
            decision_id = existing["decision_id"]
            if existing["status"] == "Draft":
                detail = lifecycle.approve_decision(conn, decision_id, decider)
                created_new = True
            else:
                detail = decisions.get_decision_detail_conn(conn, decision_id, decider)
        else:
            req = CreateDecisionRequest(
                text=DEMO_SCENARIO["text"],
                visibility=DEMO_SCENARIO["visibility"],
                program_id=DEMO_PROGRAM_ID,
                root_work_id=DEMO_ROOT_WORK_ID,
                decision_type=DEMO_SCENARIO["decision_type"],
            )
            draft = decisions.create_decision(conn, decider, req)
            detail = lifecycle.approve_decision(conn, draft.decision_id, decider)
            decision_id = detail.decision_id
            created_new = True

        # Verify all recipients belong strictly to whitelist
        invalid = [r for r in detail.recipients if r not in DEMO_WHITELIST_SET]
        if invalid:
            raise RuntimeError(f"Non-whitelisted recipients detected: {invalid}")

        return {
            "mode": "sqlite",
            "decision_id": decision_id,
            "created_new": created_new,
            "recipients": list(detail.recipients),
            "notifications_count": len(detail.notifications),
            "persisted": True,
        }
    finally:
        conn.close()


def _build_mock_fallback_state() -> dict:
    """Build idempotent demo decision + grouped notifications for VITE_USE_MOCKS=1 bridge."""
    if FALLBACK_STATE_PATH.exists():
        try:
            existing = json.loads(FALLBACK_STATE_PATH.read_text(encoding="utf-8"))
            if existing.get("decision", {}).get("decision_id") and existing.get("notifications"):
                existing["created_new"] = False
                return existing
        except Exception:
            pass

    now_iso = _now_iso()
    decision_id = "D-DEMO-001"

    # Compute BFS impacts strictly from DEMO_WORK_ITEMS and DEMO_DEPENDENCIES
    item_map = {w["work_id"]: w for w in DEMO_WORK_ITEMS}
    adj: dict[str, list[str]] = {}
    for dep in DEMO_DEPENDENCIES:
        adj.setdefault(dep["prerequisite_work_id"], []).append(dep["dependent_work_id"])

    visited: dict[str, dict] = {DEMO_ROOT_WORK_ID: {"depth": 0, "via": None, "path": [DEMO_ROOT_WORK_ID]}}
    queue = [DEMO_ROOT_WORK_ID]
    while queue:
        curr = queue.pop(0)
        meta = visited[curr]
        for nxt in adj.get(curr, []):
            if nxt not in visited and nxt in item_map:
                visited[nxt] = {"depth": meta["depth"] + 1, "via": curr, "path": meta["path"] + [nxt]}
                queue.append(nxt)

    impacts = []
    excluded = []
    by_owner: dict[str, list[dict]] = {}
    for wid, meta in visited.items():
        w = item_map[wid]
        notify = w["status"] != "Closed"
        impacts.append({
            "work_id": wid,
            "depth": meta["depth"],
            "kind": "root" if meta["depth"] == 0 else ("direct" if meta["depth"] == 1 else "indirect"),
            "via_work_id": meta["via"],
            "path": meta["path"],
            "owner_id": w["owner_id"],
            "work_status": w["status"],
            "notify_owner": notify,
            "reason": "root" if meta["depth"] == 0 else " -> ".join(meta["path"]),
        })
        if not notify:
            excluded.append({"work_id": wid, "reason": "Work item is Closed (R3: owner not notified)"})
        elif w["owner_id"] in DEMO_WHITELIST_SET:
            by_owner.setdefault(w["owner_id"], []).append(w)

    notifications = []
    for idx, (recipient_id, items) in enumerate(by_owner.items(), start=1):
        wids = [i["work_id"] for i in items]
        notifications.append({
            "notification_id": f"N-{decision_id}-{idx}",
            "idempotency_key": f"{decision_id}:{recipient_id}",
            "decision_id": decision_id,
            "recipient_id": recipient_id,
            "kind": "action",
            "work_ids": wids,
            "status": "Pending",
            "supersedes_id": None,
            "created_at": now_iso,
            "updated_at": now_iso,
            "viewed_at": None,
            "viewed_by": None,
            "history": [f"Notification created for {', '.join(wids)}"],
            "content": {
                "redacted": False,
                "decision_type": DEMO_SCENARIO["decision_type"],
                "decision_text": DEMO_SCENARIO["text"],
                "message": f"Scope change on {DEMO_PROGRAM_ID} ({DEMO_ROOT_WORK_ID}): review {', '.join(wids)}.",
                "your_items": [
                    {
                        "work_id": i["work_id"],
                        "deliverable": i["deliverable"],
                        "program_id": DEMO_PROGRAM_ID,
                        "due_date": i["due_date"],
                    }
                    for i in items
                ],
            },
        })

    state = {
        "created_new": True,
        "decision": {
            "decision_id": decision_id,
            "timestamp": now_iso,
            "program_id": DEMO_PROGRAM_ID,
            "root_work_id": DEMO_ROOT_WORK_ID,
            "decider_id": DEMO_SCENARIO["decider_id"],
            "decision_type": DEMO_SCENARIO["decision_type"],
            "status": "Approved",
            "visibility": DEMO_SCENARIO["visibility"],
            "reverses_id": None,
            "decision_text": DEMO_SCENARIO["text"],
            "processed": True,
            "impacts": impacts,
            "excluded": excluded,
            "recipients": list(by_owner.keys()),
            "notifications": notifications,
            "audit_events": [
                {
                    "decision_id": decision_id,
                    "event": "approved",
                    "actor": DEMO_SCENARIO["decider_id"],
                    "detail": {"status": "Approved", "source": "seed_demo_notifications"},
                    "ts": now_iso,
                }
            ],
        },
        "notifications": notifications,
    }
    FALLBACK_STATE_PATH.parent.mkdir(parents=True, exist_ok=True)
    FALLBACK_STATE_PATH.write_text(json.dumps(state, indent=2), encoding="utf-8")
    return state


def _serve_bridge(port: int = 8765) -> None:
    class DemoBridgeHandler(BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path != "/api/demo-fallback":
                self.send_response(404)
                self.end_headers()
                return
            payload = FALLBACK_STATE_PATH.read_text(encoding="utf-8") if FALLBACK_STATE_PATH.exists() else "{}"
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Access-Control-Allow-Origin", "http://localhost:5173")
            self.end_headers()
            self.wfile.write(payload.encode("utf-8"))

        def log_message(self, format, *args):  # noqa: A002
            return

    print(f"Serving local demo fallback bridge at http://127.0.0.1:{port}/api/demo-fallback (Ctrl+C to stop)")
    HTTPServer(("127.0.0.1", port), DemoBridgeHandler).serve_forever()


def main() -> int:
    parser = argparse.ArgumentParser(description="Seed RIPPLE Cross-Team Delivery Change demo notifications.")
    parser.add_argument("--serve-bridge", action="store_true", help="Keep a local HTTP bridge running for VITE_USE_MOCKS=1.")
    parser.add_argument("--port", type=int, default=8765, help="Port for local HTTP bridge (default: 8765).")
    args = parser.parse_args()

    print(f"[1/4] Scenario found: {DEMO_SCENARIO['title']} ({DEMO_PROGRAM_ID} / {DEMO_ROOT_WORK_ID})")
    accounts = _validate_whitelist_employees()
    print(f"[2/4] Accounts validated ({len(accounts)}): {', '.join(DEMO_WHITELIST_IDS)}")

    sqlite_result = None
    try:
        sqlite_result = _seed_sqlite_via_backend()
        status_word = "created" if sqlite_result["created_new"] else "already existed"
        print(
            f"[3/4] SQLite backend persistence succeeded: decision {sqlite_result['decision_id']} "
            f"({status_word}, {sqlite_result['notifications_count']} notifications)"
        )
        print(f"      Recipient accounts affected: {', '.join(sqlite_result['recipients'])}")
    except Exception as exc:
        print(f"[3/4] SQLite backend service unavailable ({exc}); using local mock fallback state.")

    mock_state = _build_mock_fallback_state()
    mock_recipients = mock_state["decision"]["recipients"]
    mock_status = "created" if mock_state.get("created_new") else "already existed"
    print(
        f"[4/4] Mock fallback state persisted at {FALLBACK_STATE_PATH} "
        f"({mock_status}; recipients: {', '.join(mock_recipients)})"
    )
    print("Refresh frontend at http://localhost:5173/notifications or http://localhost:5173/impact-explorer")

    if args.serve_bridge:
        _serve_bridge(args.port)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
