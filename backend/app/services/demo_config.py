"""Dedicated demo configuration: strict 5-account whitelist and P-DEMO scenario."""
from __future__ import annotations

DEMO_WHITELIST_IDS: tuple[str, ...] = ("E001", "E002", "E004", "E012", "E030")
DEMO_WHITELIST_SET: frozenset[str] = frozenset(DEMO_WHITELIST_IDS)
DEMO_PASSWORD = "ripple"

DEMO_PROGRAM_ID = "P-DEMO"
DEMO_ROOT_WORK_ID = "WDEMO-01"

DEMO_SCENARIO = {
    "id": "cross-team-delivery-change",
    "title": "Cross-Team Delivery Change",
    "description": (
        "A change to an important Product work item creates downstream actions for dependent teams. "
        "RIPPLE identifies the affected employees and coordinates their responses."
    ),
    "program_id": DEMO_PROGRAM_ID,
    "root_work_id": DEMO_ROOT_WORK_ID,
    "decision_type": "Scope change",
    "visibility": "Internal",
    "decider_id": "E001",
    "text": (
        "Scope change: Cross-Team Delivery Change for program P-DEMO; "
        "update WDEMO-01 delivery timeline and align Product & Marketing deliverables."
    ),
}

DEMO_WORK_ITEMS: list[dict[str, str]] = [
    {
        "work_id": "WDEMO-01",
        "program_id": DEMO_PROGRAM_ID,
        "deliverable": "Product Delivery Scope",
        "team": "Product",
        "owner_id": "E002",
        "status": "Open",
        "due_date": "2026-12-10",
        "visibility": "Internal",
    },
    {
        "work_id": "WDEMO-02",
        "program_id": DEMO_PROGRAM_ID,
        "deliverable": "Core Architecture Alignment",
        "team": "Product",
        "owner_id": "E002",
        "status": "Open",
        "due_date": "2026-12-12",
        "visibility": "Internal",
    },
    {
        "work_id": "WDEMO-03",
        "program_id": DEMO_PROGRAM_ID,
        "deliverable": "Cross-Team Launch Readiness",
        "team": "Marketing",
        "owner_id": "E012",
        "status": "Open",
        "due_date": "2026-12-14",
        "visibility": "Internal",
    },
    {
        "work_id": "WDEMO-04",
        "program_id": DEMO_PROGRAM_ID,
        "deliverable": "Campaign Collateral Update",
        "team": "Marketing",
        "owner_id": "E012",
        "status": "Open",
        "due_date": "2026-12-16",
        "visibility": "Internal",
    },
    {
        "work_id": "WDEMO-05",
        "program_id": DEMO_PROGRAM_ID,
        "deliverable": "Legacy Partner Freeze",
        "team": "Security",
        "owner_id": "E030",
        "status": "Closed",
        "due_date": "2026-12-05",
        "visibility": "Internal",
    },
]

DEMO_DEPENDENCIES: list[dict[str, str]] = [
    {
        "dependent_work_id": "WDEMO-02",
        "prerequisite_work_id": "WDEMO-01",
        "relationship": "requires",
    },
    {
        "dependent_work_id": "WDEMO-03",
        "prerequisite_work_id": "WDEMO-01",
        "relationship": "requires",
    },
    {
        "dependent_work_id": "WDEMO-04",
        "prerequisite_work_id": "WDEMO-02",
        "relationship": "requires",
    },
    {
        "dependent_work_id": "WDEMO-04",
        "prerequisite_work_id": "WDEMO-03",
        "relationship": "requires",
    },
    {
        "dependent_work_id": "WDEMO-05",
        "prerequisite_work_id": "WDEMO-03",
        "relationship": "informs",
    },
]


def ensure_demo_subgraph(conn) -> None:
    """Idempotently insert P-DEMO work items and dependencies without altering real workbook rows."""
    for item in DEMO_WORK_ITEMS:
        conn.execute(
            """INSERT OR IGNORE INTO work_items
               (tenant_id, work_id, program_id, deliverable, team, owner_id, status, due_date, visibility)
               VALUES ('default', ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                item["work_id"],
                item["program_id"],
                item["deliverable"],
                item["team"],
                item["owner_id"],
                item["status"],
                item["due_date"],
                item["visibility"],
            ),
        )
    for dep in DEMO_DEPENDENCIES:
        exists = conn.execute(
            """SELECT 1 FROM dependencies
               WHERE dependent_work_id = ? AND prerequisite_work_id = ?""",
            (dep["dependent_work_id"], dep["prerequisite_work_id"]),
        ).fetchone()
        if not exists:
            conn.execute(
                """INSERT INTO dependencies
                   (tenant_id, dependent_work_id, prerequisite_work_id, relationship)
                   VALUES ('default', ?, ?, ?)""",
                (dep["dependent_work_id"], dep["prerequisite_work_id"], dep["relationship"]),
            )
    conn.commit()
