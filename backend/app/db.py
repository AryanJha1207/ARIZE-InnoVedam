"""SQLite database connection, schema, and transaction management."""
from __future__ import annotations

import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path

DDL = """
CREATE TABLE IF NOT EXISTS employees(
    tenant_id TEXT NOT NULL DEFAULT 'default',
    employee_id TEXT PRIMARY KEY,
    team TEXT,
    role TEXT,
    manager_id TEXT,
    clearance TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS work_items(
    tenant_id TEXT NOT NULL DEFAULT 'default',
    work_id TEXT PRIMARY KEY,
    program_id TEXT,
    deliverable TEXT,
    owner_id TEXT,
    team TEXT,
    status TEXT,
    due_date TEXT,
    visibility TEXT
);

CREATE TABLE IF NOT EXISTS dependencies(
    tenant_id TEXT NOT NULL DEFAULT 'default',
    dependent_work_id TEXT,
    prerequisite_work_id TEXT,
    relationship TEXT,
    PRIMARY KEY(dependent_work_id, prerequisite_work_id)
);

CREATE TABLE IF NOT EXISTS decisions(
    tenant_id TEXT NOT NULL DEFAULT 'default',
    decision_id TEXT PRIMARY KEY,
    timestamp TEXT,
    program_id TEXT,
    root_work_id TEXT,
    decider_id TEXT,
    decision_type TEXT,
    status TEXT,
    visibility TEXT,
    reverses_id TEXT,
    decision_text TEXT,
    processed INTEGER NOT NULL DEFAULT 0,
    source TEXT NOT NULL DEFAULT 'workbook',
    imported_status TEXT,
    revises_id TEXT,
    created_at TEXT
);

CREATE TABLE IF NOT EXISTS decision_impacts(
    tenant_id TEXT NOT NULL DEFAULT 'default',
    decision_id TEXT,
    work_id TEXT,
    depth INTEGER,
    kind TEXT,
    via_work_id TEXT,
    path_json TEXT,
    owner_id TEXT,
    work_status TEXT,
    notify_owner INTEGER,
    reason TEXT,
    PRIMARY KEY(decision_id, work_id)
);

CREATE TABLE IF NOT EXISTS decision_excluded(
    tenant_id TEXT NOT NULL DEFAULT 'default',
    decision_id TEXT,
    work_id TEXT,
    reason TEXT,
    PRIMARY KEY(decision_id, work_id)
);

CREATE TABLE IF NOT EXISTS notifications(
    tenant_id TEXT NOT NULL DEFAULT 'default',
    notification_id TEXT PRIMARY KEY,
    decision_id TEXT,
    recipient_id TEXT,
    kind TEXT,
    work_ids_json TEXT,
    status TEXT,
    supersedes_id TEXT,
    content_json TEXT,
    history_json TEXT,
    idempotency_key TEXT UNIQUE NOT NULL,
    created_at TEXT,
    updated_at TEXT,
    viewed_at TEXT,
    viewed_by TEXT
);

CREATE TABLE IF NOT EXISTS action_logs(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tenant_id TEXT NOT NULL DEFAULT 'default',
    notification_id TEXT,
    from_status TEXT,
    to_status TEXT,
    actor TEXT,
    note TEXT,
    ts TEXT
);

CREATE TABLE IF NOT EXISTS audit_logs(
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    tenant_id TEXT NOT NULL DEFAULT 'default',
    ts TEXT,
    decision_id TEXT,
    event TEXT,
    actor TEXT,
    detail_json TEXT
);

CREATE TABLE IF NOT EXISTS review_queue(
    review_id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL DEFAULT 'default',
    decision_id TEXT,
    notification_id TEXT,
    reason TEXT,
    state TEXT NOT NULL DEFAULT 'Open',
    created_at TEXT,
    resolved_at TEXT
);

CREATE TABLE IF NOT EXISTS counters(
    name TEXT PRIMARY KEY,
    value INTEGER NOT NULL
);

CREATE TRIGGER IF NOT EXISTS audit_no_update BEFORE UPDATE ON audit_logs
BEGIN
    SELECT RAISE(ABORT, 'audit_logs is append-only');
END;

CREATE TRIGGER IF NOT EXISTS audit_no_delete BEFORE DELETE ON audit_logs
BEGIN
    SELECT RAISE(ABORT, 'audit_logs is append-only');
END;

CREATE INDEX IF NOT EXISTS ix_notif_dec ON notifications(decision_id);
CREATE INDEX IF NOT EXISTS ix_notif_rcpt ON notifications(recipient_id);
CREATE INDEX IF NOT EXISTS ix_audit_dec ON audit_logs(decision_id);
CREATE INDEX IF NOT EXISTS ix_review_dec ON review_queue(decision_id);
CREATE INDEX IF NOT EXISTS ix_dec_reverses ON decisions(reverses_id);
"""


def db_path() -> str:
    p = os.getenv("DB_PATH", "ripple.db")
    return p if os.path.isabs(p) else str(Path(__file__).resolve().parents[2] / p)


def connect(path: str | None = None) -> sqlite3.Connection:
    c = sqlite3.connect(path or db_path(), timeout=30, isolation_level=None, check_same_thread=False)
    c.row_factory = sqlite3.Row
    c.execute("PRAGMA journal_mode=WAL")
    c.execute("PRAGMA foreign_keys=ON")
    c.execute("PRAGMA busy_timeout=30000")
    return c


@contextmanager
def tx(conn: sqlite3.Connection):
    conn.execute("BEGIN IMMEDIATE")
    try:
        yield conn
    except BaseException:
        try:
            conn.execute("ROLLBACK")
        except sqlite3.OperationalError:
            pass
        raise
    else:
        try:
            conn.execute("COMMIT")
        except BaseException:
            try:
                conn.execute("ROLLBACK")
            except sqlite3.OperationalError:
                pass
            raise


def get_db():
    c = connect()
    try:
        yield c
    finally:
        c.close()


def _execute_sql_script(conn: sqlite3.Connection, script: str) -> None:
    """Execute complete SQLite statements without executescript's implicit COMMIT."""
    statement = ""
    for line in script.splitlines(keepends=True):
        statement += line
        if sqlite3.complete_statement(statement):
            if statement.strip():
                conn.execute(statement)
            statement = ""
    if statement.strip():
        raise sqlite3.OperationalError("incomplete SQL statement in schema")


def init_db(conn: sqlite3.Connection) -> None:
    _execute_sql_script(conn, DDL)
    for col in ("viewed_at", "viewed_by"):
        try:
            conn.execute(f"ALTER TABLE notifications ADD COLUMN {col} TEXT")
        except sqlite3.OperationalError:
            pass


def reset_derived(conn: sqlite3.Connection) -> None:
    """Wipe derived state and recreate audit_logs cleanly."""
    conn.execute("DELETE FROM decision_impacts")
    conn.execute("DELETE FROM decision_excluded")
    conn.execute("DELETE FROM notifications")
    conn.execute("DELETE FROM action_logs")
    conn.execute("DELETE FROM review_queue")
    conn.execute("DELETE FROM counters")
    conn.execute("DROP TABLE IF EXISTS audit_logs")
    init_db(conn)
    # Reset sqlite_sequence for audit_logs if it exists
    try:
        conn.execute("DELETE FROM sqlite_sequence WHERE name='audit_logs'")
    except sqlite3.OperationalError:
        pass
