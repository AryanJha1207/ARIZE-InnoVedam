"""Repository layer for SQLite database operations."""
from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timedelta, timezone
from typing import Any

from app.schemas import Decision, Dependency, Employee, ImpactItem, Notification, WorkItem

IST = timezone(timedelta(hours=5, minutes=30))


def now_iso() -> str:
    return datetime.now(IST).isoformat(timespec="seconds")


# ============================================================================
# Employees, Work Items, Dependencies
# ============================================================================

def load_org_rows(conn: sqlite3.Connection, org: Any) -> None:
    """Insert employees, work items, and dependencies into the DB."""
    for emp in org.employees:
        conn.execute(
            """INSERT OR REPLACE INTO employees(tenant_id, employee_id, team, role, manager_id, clearance)
               VALUES ('default', ?, ?, ?, ?, ?)""",
            (emp.employee_id, emp.team, emp.role, emp.manager_id, emp.clearance),
        )

    for w in org.work_items:
        conn.execute(
            """INSERT OR REPLACE INTO work_items(tenant_id, work_id, program_id, deliverable, owner_id, team, status, due_date, visibility)
               VALUES ('default', ?, ?, ?, ?, ?, ?, ?, ?)""",
            (w.work_id, w.program_id, w.deliverable, w.owner_id, w.team, w.status, w.due_date, w.visibility),
        )

    for dep in org.dependencies:
        conn.execute(
            """INSERT OR REPLACE INTO dependencies(tenant_id, dependent_work_id, prerequisite_work_id, relationship)
               VALUES ('default', ?, ?, ?)""",
            (dep.dependent_work_id, dep.prerequisite_work_id, dep.relationship),
        )


def get_employee(conn: sqlite3.Connection, emp_id: str) -> Employee | None:
    cur = conn.execute(
        "SELECT employee_id, team, role, manager_id, clearance FROM employees WHERE employee_id = ?",
        (emp_id,),
    )
    row = cur.fetchone()
    if row is None:
        return None
    return Employee(
        employee_id=row["employee_id"],
        team=row["team"],
        role=row["role"],
        manager_id=row["manager_id"],
        clearance=row["clearance"],
    )


def list_employees(conn: sqlite3.Connection) -> list[Employee]:
    cur = conn.execute(
        "SELECT employee_id, team, role, manager_id, clearance FROM employees ORDER BY employee_id"
    )
    return [
        Employee(
            employee_id=row["employee_id"],
            team=row["team"],
            role=row["role"],
            manager_id=row["manager_id"],
            clearance=row["clearance"],
        )
        for row in cur.fetchall()
    ]


def list_work_items(conn: sqlite3.Connection) -> list[WorkItem]:
    cur = conn.execute(
        "SELECT work_id, program_id, deliverable, owner_id, team, status, due_date, visibility FROM work_items ORDER BY work_id"
    )
    return [
        WorkItem(
            work_id=row["work_id"],
            program_id=row["program_id"],
            deliverable=row["deliverable"],
            owner_id=row["owner_id"],
            team=row["team"],
            status=row["status"],
            due_date=row["due_date"],
            visibility=row["visibility"],
        )
        for row in cur.fetchall()
    ]


def list_dependencies(conn: sqlite3.Connection) -> list[Dependency]:
    cur = conn.execute(
        "SELECT dependent_work_id, prerequisite_work_id, relationship FROM dependencies ORDER BY dependent_work_id, prerequisite_work_id"
    )
    return [
        Dependency(
            dependent_work_id=row["dependent_work_id"],
            prerequisite_work_id=row["prerequisite_work_id"],
            relationship=row["relationship"],
        )
        for row in cur.fetchall()
    ]


# ============================================================================
# Decisions
# ============================================================================

def insert_decision(
    conn: sqlite3.Connection,
    decision_id: str,
    timestamp: str,
    program_id: str,
    root_work_id: str,
    decider_id: str,
    decision_type: str,
    status: str,
    visibility: str,
    decision_text: str,
    reverses_id: str | None = None,
    processed: int = 0,
    source: str = "workbook",
    imported_status: str | None = None,
    revises_id: str | None = None,
    created_at: str | None = None,
) -> None:
    conn.execute(
        """INSERT OR REPLACE INTO decisions(
               tenant_id, decision_id, timestamp, program_id, root_work_id,
               decider_id, decision_type, status, visibility, reverses_id,
               decision_text, processed, source, imported_status, revises_id, created_at
           ) VALUES ('default', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (
            decision_id,
            timestamp,
            program_id,
            root_work_id,
            decider_id,
            decision_type,
            status,
            visibility,
            reverses_id,
            decision_text,
            processed,
            source,
            imported_status or status,
            revises_id,
            created_at or now_iso(),
        ),
    )


def get_decision(conn: sqlite3.Connection, decision_id: str) -> dict[str, Any] | None:
    cur = conn.execute("SELECT * FROM decisions WHERE decision_id = ?", (decision_id,))
    row = cur.fetchone()
    return dict(row) if row else None


def list_decisions(
    conn: sqlite3.Connection,
    status: str | None = None,
    program_id: str | None = None,
) -> list[dict[str, Any]]:
    query = "SELECT * FROM decisions WHERE 1=1"
    params: list[Any] = []
    if status:
        query += " AND status = ?"
        params.append(status)
    if program_id:
        query += " AND program_id = ?"
        params.append(program_id)
    query += " ORDER BY timestamp ASC, decision_id ASC"
    cur = conn.execute(query, params)
    return [dict(row) for row in cur.fetchall()]


def update_decision(conn: sqlite3.Connection, decision_id: str, **fields: Any) -> None:
    if not fields:
        return
    set_clause = ", ".join(f"{k} = ?" for k in fields)
    params = list(fields.values()) + [decision_id]
    conn.execute(f"UPDATE decisions SET {set_clause} WHERE decision_id = ?", params)


def assert_referential_integrity(conn: sqlite3.Connection) -> None:
    """Validate persisted relationships because the frozen SQLite schema has no FK clauses."""
    checks = {
        "work owner": "SELECT w.work_id FROM work_items w LEFT JOIN employees e ON e.employee_id=w.owner_id WHERE e.employee_id IS NULL LIMIT 1",
        "dependency dependent": "SELECT d.dependent_work_id FROM dependencies d LEFT JOIN work_items w ON w.work_id=d.dependent_work_id WHERE w.work_id IS NULL LIMIT 1",
        "dependency prerequisite": "SELECT d.prerequisite_work_id FROM dependencies d LEFT JOIN work_items w ON w.work_id=d.prerequisite_work_id WHERE w.work_id IS NULL LIMIT 1",
        "decision root": "SELECT d.decision_id FROM decisions d LEFT JOIN work_items w ON w.work_id=d.root_work_id WHERE w.work_id IS NULL LIMIT 1",
        "decision decider": "SELECT d.decision_id FROM decisions d LEFT JOIN employees e ON e.employee_id=d.decider_id WHERE e.employee_id IS NULL LIMIT 1",
        "reversal target": "SELECT d.decision_id FROM decisions d LEFT JOIN decisions t ON t.decision_id=d.reverses_id WHERE d.reverses_id IS NOT NULL AND t.decision_id IS NULL LIMIT 1",
        "impact decision": "SELECT i.decision_id FROM decision_impacts i LEFT JOIN decisions d ON d.decision_id=i.decision_id WHERE d.decision_id IS NULL LIMIT 1",
        "impact work": "SELECT i.work_id FROM decision_impacts i LEFT JOIN work_items w ON w.work_id=i.work_id WHERE w.work_id IS NULL LIMIT 1",
        "excluded decision": "SELECT x.decision_id FROM decision_excluded x LEFT JOIN decisions d ON d.decision_id=x.decision_id WHERE d.decision_id IS NULL LIMIT 1",
        "excluded work": "SELECT x.work_id FROM decision_excluded x LEFT JOIN work_items w ON w.work_id=x.work_id WHERE w.work_id IS NULL LIMIT 1",
        "notification decision": "SELECT n.notification_id FROM notifications n LEFT JOIN decisions d ON d.decision_id=n.decision_id WHERE d.decision_id IS NULL LIMIT 1",
        "notification recipient": "SELECT n.notification_id FROM notifications n LEFT JOIN employees e ON e.employee_id=n.recipient_id WHERE e.employee_id IS NULL LIMIT 1",
        "notification supersedes": "SELECT n.notification_id FROM notifications n LEFT JOIN notifications s ON s.notification_id=n.supersedes_id WHERE n.supersedes_id IS NOT NULL AND s.notification_id IS NULL LIMIT 1",
        "action log notification": "SELECT a.id FROM action_logs a LEFT JOIN notifications n ON n.notification_id=a.notification_id WHERE n.notification_id IS NULL LIMIT 1",
        "review decision": "SELECT r.review_id FROM review_queue r LEFT JOIN decisions d ON d.decision_id=r.decision_id WHERE d.decision_id IS NULL LIMIT 1",
        "review notification": "SELECT r.review_id FROM review_queue r LEFT JOIN notifications n ON n.notification_id=r.notification_id WHERE r.notification_id IS NOT NULL AND n.notification_id IS NULL LIMIT 1",
    }
    for label, query in checks.items():
        row = conn.execute(query).fetchone()
        if row is not None:
            raise sqlite3.IntegrityError(f"orphaned {label} reference: {row[0]}")
    foreign_key_errors = conn.execute("PRAGMA foreign_key_check").fetchall()
    if foreign_key_errors:
        raise sqlite3.IntegrityError(f"SQLite foreign-key violations: {foreign_key_errors!r}")


# ============================================================================
# Counters & IDs
# ============================================================================

def next_id(conn: sqlite3.Connection, name: str, fmt: str = "N{:04d}") -> str:
    """Generate sequential IDs using the counters table."""
    cur = conn.execute(
        """INSERT INTO counters (name, value) VALUES (?, 1)
           ON CONFLICT(name) DO UPDATE SET value = value + 1
           RETURNING value""",
        (name,),
    )
    val = cur.fetchone()[0]
    return fmt.format(val)


# ============================================================================
# Audit Logs
# ============================================================================

def append_audit(
    conn: sqlite3.Connection,
    decision_id: str,
    event: str,
    actor: str,
    detail: dict[str, Any] | None = None,
    ts: str | None = None,
) -> None:
    conn.execute(
        """INSERT INTO audit_logs (tenant_id, ts, decision_id, event, actor, detail_json)
           VALUES ('default', ?, ?, ?, ?, ?)""",
        (ts or now_iso(), decision_id, event, actor, json.dumps(detail or {})),
    )


def list_audit(conn: sqlite3.Connection, decision_id: str | None = None) -> list[dict[str, Any]]:
    query = "SELECT seq, ts, decision_id, event, actor, detail_json FROM audit_logs"
    params = []
    if decision_id:
        query += " WHERE decision_id = ?"
        params.append(decision_id)
    query += " ORDER BY seq ASC"
    cur = conn.execute(query, params)
    res = []
    for row in cur.fetchall():
        res.append({
            "seq": row["seq"],
            "ts": row["ts"],
            "decision_id": row["decision_id"],
            "event": row["event"],
            "actor": row["actor"],
            "detail": json.loads(row["detail_json"]),
        })
    return res


# ============================================================================
# Decision Impacts & Excluded
# ============================================================================

def save_impact(
    conn: sqlite3.Connection,
    decision_id: str,
    impact_items: list[Any],
    excluded: list[Any] | None = None,
) -> None:
    conn.execute("DELETE FROM decision_impacts WHERE decision_id = ?", (decision_id,))
    conn.execute("DELETE FROM decision_excluded WHERE decision_id = ?", (decision_id,))

    for item in impact_items:
        conn.execute(
            """INSERT INTO decision_impacts (
                   tenant_id, decision_id, work_id, depth, kind, via_work_id,
                   path_json, owner_id, work_status, notify_owner, reason
               ) VALUES ('default', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                decision_id,
                item.work_id,
                item.depth,
                item.kind,
                item.via_work_id,
                json.dumps(item.path),
                item.owner_id,
                item.work_status,
                1 if item.notify_owner else 0,
                item.reason,
            ),
        )

    if excluded:
        for exc in excluded:
            conn.execute(
                """INSERT INTO decision_excluded (tenant_id, decision_id, work_id, reason)
                   VALUES ('default', ?, ?, ?)""",
                (decision_id, exc["work_id"], exc["reason"]),
            )


def load_excluded(conn: sqlite3.Connection, decision_id: str) -> list[dict[str, str]]:
    """Load the persisted excluded-item snapshot in deterministic order."""
    rows = conn.execute(
        "SELECT work_id, reason FROM decision_excluded WHERE decision_id = ? ORDER BY work_id ASC",
        (decision_id,),
    ).fetchall()
    return [{"work_id": row["work_id"], "reason": row["reason"]} for row in rows]


def load_impact(conn: sqlite3.Connection, decision_id: str) -> list[ImpactItem]:
    cur = conn.execute(
        """SELECT work_id, depth, kind, via_work_id, path_json, owner_id, work_status, notify_owner, reason
           FROM decision_impacts WHERE decision_id = ? ORDER BY depth ASC""",
        (decision_id,),
    )
    items = []
    for row in cur.fetchall():
        items.append(
            ImpactItem(
                work_id=row["work_id"],
                depth=row["depth"],
                kind=row["kind"],
                via_work_id=row["via_work_id"],
                path=json.loads(row["path_json"]),
                owner_id=row["owner_id"],
                work_status=row["work_status"],
                notify_owner=bool(row["notify_owner"]),
                reason=row["reason"],
            )
        )
    return items


# ============================================================================
# Notifications & Action Logs
# ============================================================================

def notification_exists(conn: sqlite3.Connection, idempotency_key: str) -> bool:
    cur = conn.execute("SELECT 1 FROM notifications WHERE idempotency_key = ? LIMIT 1", (idempotency_key,))
    return cur.fetchone() is not None


def insert_notification(
    conn: sqlite3.Connection,
    notification_id: str,
    decision_id: str,
    recipient_id: str,
    kind: str,
    work_ids: list[str],
    status: str,
    content: dict[str, Any],
    idempotency_key: str,
    supersedes_id: str | None = None,
    created_at: str | None = None,
    updated_at: str | None = None,
) -> bool:
    """Insert notification with idempotency check. Returns True if inserted, False if conflicted."""
    ts = created_at or now_iso()
    cur = conn.execute(
        """INSERT INTO notifications (
               tenant_id, notification_id, decision_id, recipient_id, kind,
               work_ids_json, status, supersedes_id, content_json, history_json,
               idempotency_key, created_at, updated_at
           ) VALUES ('default', ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, ?, ?)
           ON CONFLICT(idempotency_key) DO NOTHING""",
        (
            notification_id,
            decision_id,
            recipient_id,
            kind,
            json.dumps(work_ids),
            status,
            supersedes_id,
            json.dumps(content),
            idempotency_key,
            ts,
            updated_at or ts,
        ),
    )
    return cur.rowcount > 0


def get_notification(conn: sqlite3.Connection, notification_id: str) -> dict[str, Any] | None:
    cur = conn.execute("SELECT * FROM notifications WHERE notification_id = ?", (notification_id,))
    row = cur.fetchone()
    if not row:
        return None
    d = dict(row)
    d["work_ids"] = json.loads(d["work_ids_json"])
    d["content"] = json.loads(d["content_json"])
    d["history"] = json.loads(d["history_json"])
    return d


def list_notifications(
    conn: sqlite3.Connection,
    decision_id: str | None = None,
    recipient_id: str | None = None,
    status: str | None = None,
    kind: str | None = None,
) -> list[dict[str, Any]]:
    query = "SELECT * FROM notifications WHERE 1=1"
    params: list[Any] = []
    if decision_id:
        query += " AND decision_id = ?"
        params.append(decision_id)
    if recipient_id:
        query += " AND recipient_id = ?"
        params.append(recipient_id)
    if status:
        query += " AND status = ?"
        params.append(status)
    if kind:
        query += " AND kind = ?"
        params.append(kind)
    query += " ORDER BY created_at ASC, notification_id ASC"
    cur = conn.execute(query, params)
    res = []
    for row in cur.fetchall():
        d = dict(row)
        d["work_ids"] = json.loads(d["work_ids_json"])
        d["content"] = json.loads(d["content_json"])
        d["history"] = json.loads(d["history_json"])
        res.append(d)
    return res


def update_notification(conn: sqlite3.Connection, notification_id: str, **fields: Any) -> None:
    if not fields:
        return
    fields["updated_at"] = now_iso()
    set_clause = ", ".join(f"{k} = ?" for k in fields)
    params = list(fields.values()) + [notification_id]
    conn.execute(f"UPDATE notifications SET {set_clause} WHERE notification_id = ?", params)


def insert_action_log(
    conn: sqlite3.Connection,
    notification_id: str,
    from_status: str,
    to_status: str,
    actor: str,
    note: str | None = None,
    ts: str | None = None,
) -> None:
    conn.execute(
        """INSERT INTO action_logs (tenant_id, notification_id, from_status, to_status, actor, note, ts)
           VALUES ('default', ?, ?, ?, ?, ?, ?)""",
        (notification_id, from_status, to_status, actor, note or "", ts or now_iso()),
    )


# ============================================================================
# Review Queue
# ============================================================================

def insert_review(
    conn: sqlite3.Connection,
    review_id: str,
    decision_id: str | None,
    notification_id: str | None,
    reason: str,
    state: str = "Open",
    created_at: str | None = None,
) -> None:
    conn.execute(
        """INSERT INTO review_queue (tenant_id, review_id, decision_id, notification_id, reason, state, created_at)
           VALUES ('default', ?, ?, ?, ?, ?, ?)""",
        (review_id, decision_id, notification_id, reason, state, created_at or now_iso()),
    )


def list_reviews(conn: sqlite3.Connection, state: str | None = None) -> list[dict[str, Any]]:
    query = "SELECT * FROM review_queue WHERE 1=1"
    params = []
    if state:
        query += " AND state = ?"
        params.append(state)
    query += " ORDER BY created_at ASC"
    cur = conn.execute(query, params)
    return [dict(row) for row in cur.fetchall()]
