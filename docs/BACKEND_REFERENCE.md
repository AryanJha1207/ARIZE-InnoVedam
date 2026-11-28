# Ripple Intelligence — Backend Technical Reference

*Generated: 2026-11-28 | Commit: `f73b28d08c86c86f8de7737c9a23a18edae3b524` | Test Suite: 114 passed, 2 skipped (100% green)*

---

## Quick Navigation

- [1. Quick Reference Map](#1-quick-reference-map)
- [2. Data Layer (SQLite + Repository)](#2-data-layer-sqlite-repository)
- [3. Core Domain Models](#3-core-domain-models)
- [4. Service Layer — Pipeline & Lifecycle](#4-service-layer-pipeline-lifecycle)
- [5. Service Layer — Reversals & Actions](#5-service-layer-reversals-actions)
- [6. Service Layer — Visibility & Admin](#6-service-layer-visibility-admin)
- [7. Service Layer — Mock & Auth](#7-service-layer-mock-auth)
- [8. API Layer — Endpoint Reference](#8-api-layer-endpoint-reference)
- [9. Dynamic Variables & Configuration](#9-dynamic-variables-configuration)
- [10. Data Flows (Request → Response)](#10-data-flows-request-response)
- [11. Testing & Verification](#11-testing-verification)
- [12. Extension Points & Seams](#12-extension-points-seams)
- [Appendix A: Dynamic Variable Index](#appendix-a-dynamic-variable-index)
- [Appendix B: Error Code Index](#appendix-b-error-code-index)
- [Appendix C: State Machine Index](#appendix-c-state-machine-index)
- [Appendix D: God Node Coverage Verification](#appendix-d-god-node-coverage-verification)
- [Appendix E: Source File Quick Reference](#appendix-e-source-file-quick-reference)

---

## 1. Quick Reference Map

Ripple Intelligence turns approved business decisions into deterministic downstream impact discovery, targeted action notifications, and controlled state reconciliation. It operates under a strict four-layer unidirectional modular monolith architecture.

### 1.1 Architectural Topology & Trust Boundaries

```
┌─────────────────────────────────────────────────────────────┐
│                          FastAPI                            │
│  backend/app/api/ (org, decisions, notifications, audit,    │
│                    admin)                                   │
└──────────────────────────────┬──────────────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────┐
│                       Services Layer                        │
│  backend/app/services/ (pipeline, lifecycle, reversal,      │
│                         actions, review, visibility, admin, │
│                         graph, orgcache, messaging, mock)   │
└──────────────────────────────┬──────────────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────┐
│                      Repository Layer                       │
│  backend/app/repo.py (SQL execution, thin model mapping)    │
└──────────────────────────────┬──────────────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────┐
│                      Database & State                       │
│  backend/app/db.py (SQLite WAL, BEGIN IMMEDIATE, triggers)  │
└─────────────────────────────────────────────────────────────┘
```

**Trust Boundary Invariant:**
- The Large Language Model (LLM) is strictly quarantined behind `backend/app/services/messaging.py:L8-L34` and optional interpreter fallback (`backend/app/services/decisions.py:L208-L212`).
- The LLM **never** sees the full organizational graph, **never** computes impact reachability, **never** selects recipients, and **never** mutates database state.
- Redaction (Rule R4) is applied in deterministic code (`backend/app/services/visibility.py`) **before** any content reaches message polishing.

### 1.2 Core Domain Rules (R1–R5) Reference Summary

- **R1 (Approval Gate):** Only decisions with `status == "Approved"` trigger impact analysis and notification delivery (`backend/app/services/lifecycle.py:L14-L51`). Drafts are saved, audited with `held_no_action`, and generate 0 notifications.
- **R2 (Transitive Reachability):** Impact flows unidirectionally `prerequisite -> dependent` using BFS graph traversal rooted at `root_work_id` (depth 0, root included) (`backend/app/services/pipeline.py:L15-L73`).
- **R3 (Recipient Selection):** Distinct owners of **Open** affected work items receive notifications (`backend/app/services/pipeline.py:L76-L82`). Closed items are traversed (pass-through) but do not generate notifications for their owners. Exactly one notification per distinct owner per decision.
- **R4 (Clearance & Redaction):** `Internal` (rank 0) < `Confidential` (rank 1). If `rank(viewer.clearance) < rank(decision.visibility)`, strip decision text, decider, root deliverable, and peer items, providing only safe action context (`backend/app/services/visibility.py:L21-L151`).
- **R5 (Reversals):** Decisions with `reverses_id` reuse the exact stored scope of the target decision (`repo.load_impact`). Active notifications become `ReviewRequired` + review item; `Pending` becomes `Withdrawn`. Emits correction notifications to original recipients (`backend/app/services/reversal.py:L19-L199`).

### 1.3 Graphify Knowledge Graph & Community Hubs

According to `graphify-out/GRAPH_REPORT.md` (668 nodes, 1970 edges, 26 communities):
- **8 Core God Nodes:**
  1. `Employee` (`backend/app/schemas.py:L10`): 72 edges — Domain entity across auth, permissions, recipients, and schemas.
  2. `connect()` (`backend/app/db.py:L157`): 64 edges — Database factory enforcing WAL mode, busy timeout, and transactions.
  3. `Org` (`backend/app/core/ingest.py:L13`): 52 edges — Graph container with indexed adjacency maps.
  4. `RippleEngine` (`backend/app/engine.py:L23`): 36 edges — Ground-truth B1 baseline simulator.
  5. `ApiError` (`backend/app/services/errors.py:L4`): 35 edges — Universal JSON envelope exception.
  6. `create_app()` (`backend/app/main.py:L45`): 35 edges — FastAPI application factory with auto-discovery.
  7. `get_org()` (`backend/app/services/orgcache.py:L26`): 27 edges — Cached DB-backed `Org` builder.
  8. `apply_reversal()` (`backend/app/services/reversal.py:L19`): 27 edges — Deterministic R5 reconciliation pipeline.

### 1.4 Domain Ambiguities (A1–A9) & Design Decisions (Q1–Q6) Mapping

Cross-referenced from `docs/ASSUMPTIONS.md` to backend implementation:

| Identifier | Subject | Technical Implementation & Invariant | Code Location | Verifying Test |
|---|---|---|---|---|
| **A1** | Notify decider if owner? | Strict R3 literal: root is included, and owner is notified if item is Open. | `backend/app/services/pipeline.py:L32-L42` | `test_api_golden.py::test_golden_headline_numbers` |
| **A2** | Closed root work items | Closed root is traversed to discover downstream dependents, but owner is not notified. | `backend/app/services/pipeline.py:L37-L40` | `test_api_lifecycle.py::test_closed_root_pass_through` |
| **A3** | Safe action context | Redacted message lists own work items + safe generic instruction. | `backend/app/services/visibility.py:L59-L98` | `test_api_leaks.py::test_exhaustive_leak_sweep` |
| **A4** | Reversal recipient scope | Reversal emits corrections to the exact original recipient set. | `backend/app/services/reversal.py:L142-L196` | `test_api_reversal.py::test_reversal_parity_with_engine` |
| **A5** | Redaction on reversal | Evaluated against reversal's own visibility. | `backend/app/services/reversal.py:L151` | `test_api_reversal.py::test_reversal_visibility_redaction` |
| **A6** | Work item status snapshot | Item status taken as imported snapshot and frozen in `decision_impacts`. | `backend/app/repo.py:L263-L280` | `test_api_db.py` |
| **A7** | `Revised` decision status | DB-only column `revises_id`; `/revise` returns 501 stub awaiting B1. | `backend/app/services/revision.py:L11-L22` | `test_api_review.py::test_revise_endpoint_returns_501` |
| **A8** | Authoritative specification | Strict compliance with participant workbook rules R1–R5. | `engine.py`, `pipeline.py` | `test_api_contract.py` |
| **A9** | Free-text decision intake | Multi-tier: overrides → template regex → LLM fallback → 422 clarification. | `decisions.py:L166-L228` | `test_api_decisions.py::test_create_decision_draft_with_overrides` |
| **Q1** | Propagation conditions | Unconditional reachability per Rule R2. Cycle safe via visited set. | `backend/app/services/pipeline.py:L27-L68` | `test_engine.py::test_transitive_reachability_bfs` |
| **Q2** | Uncertain / review queue | `review_queue` reserved for structural blocks and action reconciliation. | `backend/app/services/actions.py:L105`, `backend/app/services/reversal.py:L123` | `test_api_actions.py::test_blocked_creates_review_item` |
| **Q3** | LLM role in pipeline | LLM never selects recipients or computes reachability (deterministic core). | `pipeline.py`, `messaging.py` | `test_api_review.py::test_llm_disabled_never_imports_llm` |
| **Q4** | Recipient criteria | Distinct owners of Open affected items. Exactly 1 notification per distinct owner. | `backend/app/services/pipeline.py:L76-L82` | `test_api_golden.py::test_golden_headline_numbers` |
| **Q5** | Reversal scope discovery | Stored scope from `decision_impacts` reused; never calls `discover_impact`. | `backend/app/services/reversal.py:L49` | `test_api_reversal.py::test_reversal_reuses_stored_scope` |
| **Q6** | Manager escalation | `manager_id` validated during ingest; escalation routing reserved for v2 policy. | `backend/app/core/ingest.py:L73` | `test_api_db.py::test_import_workbook_valid` |

---

## 2. Data Layer (SQLite + Repository)

**Primary Sources:** `backend/app/db.py`, `backend/app/repo.py`

### 2.1 Database Schema, Triggers & Invariants

The database DDL is defined in `backend/app/db.py:L9-L147`. It establishes 10 relational tables, 1 sequence counters table, 2 triggers, and 5 performance indexes.

```sql
-- DDL Summary (backend/app/db.py:L9-L147)
CREATE TABLE employees (
    tenant_id TEXT NOT NULL DEFAULT 'default',
    employee_id TEXT PRIMARY KEY,
    team TEXT,
    role TEXT,
    manager_id TEXT,
    clearance TEXT NOT NULL  -- CHECK: 'Internal' | 'Confidential'
);

CREATE TABLE work_items (
    tenant_id TEXT NOT NULL DEFAULT 'default',
    work_id TEXT PRIMARY KEY,
    program_id TEXT,
    deliverable TEXT,
    owner_id TEXT,
    team TEXT,
    status TEXT,            -- CHECK: 'Open' | 'Closed'
    due_date TEXT,
    visibility TEXT         -- CHECK: 'Internal' | 'Confidential'
);

CREATE TABLE dependencies (
    tenant_id TEXT NOT NULL DEFAULT 'default',
    dependent_work_id TEXT,
    prerequisite_work_id TEXT,
    relationship TEXT,      -- 'requires'
    PRIMARY KEY(dependent_work_id, prerequisite_work_id)
);

CREATE TABLE decisions (
    tenant_id TEXT NOT NULL DEFAULT 'default',
    decision_id TEXT PRIMARY KEY,
    timestamp TEXT,
    program_id TEXT,
    root_work_id TEXT,
    decider_id TEXT,
    decision_type TEXT,
    status TEXT,            -- 'Draft' | 'Approved' | 'Reversed' | 'Revised'
    visibility TEXT,        -- 'Internal' | 'Confidential'
    reverses_id TEXT,       -- Self-FK to decisions.decision_id
    decision_text TEXT,
    processed INTEGER NOT NULL DEFAULT 0,
    source TEXT NOT NULL DEFAULT 'workbook', -- 'workbook' | 'ui'
    imported_status TEXT,
    revises_id TEXT,        -- DB-only column for stretch revisions
    created_at TEXT
);

CREATE TABLE decision_impacts (
    tenant_id TEXT NOT NULL DEFAULT 'default',
    decision_id TEXT,
    work_id TEXT,
    depth INTEGER,
    kind TEXT,              -- 'root' | 'direct' | 'indirect'
    via_work_id TEXT,
    path_json TEXT,         -- JSON array of work_id strings: e.g. ["W001", "W002"]
    owner_id TEXT,
    work_status TEXT,       -- 'Open' | 'Closed'
    notify_owner INTEGER,   -- 1 if Open, 0 if Closed
    reason TEXT,
    PRIMARY KEY(decision_id, work_id)
);

CREATE TABLE decision_excluded (
    tenant_id TEXT NOT NULL DEFAULT 'default',
    decision_id TEXT,
    work_id TEXT,
    reason TEXT,
    PRIMARY KEY(decision_id, work_id)
);

CREATE TABLE notifications (
    tenant_id TEXT NOT NULL DEFAULT 'default',
    notification_id TEXT PRIMARY KEY,
    decision_id TEXT,
    recipient_id TEXT,
    kind TEXT,              -- 'action' | 'correction'
    work_ids_json TEXT,     -- JSON array of strings: e.g. ["W002", "W003"]
    status TEXT,            -- 'Pending'|'Acknowledged'|'InProgress'|'Completed'|'Blocked'|'Withdrawn'|'ReviewRequired'
    supersedes_id TEXT,     -- Points to previous notification_id if kind=='correction'
    content_json TEXT,      -- Full rendered JSON payload
    history_json TEXT,      -- JSON array of status transition strings
    idempotency_key TEXT UNIQUE NOT NULL, -- SHA-256 hash
    created_at TEXT,
    updated_at TEXT
);

CREATE TABLE action_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tenant_id TEXT NOT NULL DEFAULT 'default',
    notification_id TEXT,
    from_status TEXT,
    to_status TEXT,
    actor TEXT,
    note TEXT,
    ts TEXT
);

CREATE TABLE audit_logs (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    tenant_id TEXT NOT NULL DEFAULT 'default',
    ts TEXT,
    decision_id TEXT,
    event TEXT,
    actor TEXT,
    detail_json TEXT
);

CREATE TABLE review_queue (
    review_id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL DEFAULT 'default',
    decision_id TEXT,
    notification_id TEXT,
    reason TEXT,
    state TEXT NOT NULL DEFAULT 'Open', -- 'Open' | 'Resolved'
    created_at TEXT,
    resolved_at TEXT
);

CREATE TABLE counters (
    name TEXT PRIMARY KEY,
    value INTEGER NOT NULL
);
```

#### Invariants & Integrity Constraints
1. **Append-Only Audit Log:** Triggers enforce audit immutability (`backend/app/db.py:L134-L143`):
   ```sql
   CREATE TRIGGER audit_no_update BEFORE UPDATE ON audit_logs
   BEGIN SELECT RAISE(ABORT, 'audit_logs is append-only'); END;

   CREATE TRIGGER audit_no_delete BEFORE DELETE ON audit_logs
   BEGIN SELECT RAISE(ABORT, 'audit_logs is append-only'); END;
   ```
   *Mutation Rule:* `audit_logs` records cannot be updated or deleted under normal operations. Resetting requires `DROP TABLE audit_logs` inside `reset_derived()` (`backend/app/db.py:L196-L208`).
2. **Notification Idempotency Key:** `notifications.idempotency_key` is strictly `UNIQUE` (`backend/app/db.py:L92`). Duplicate insertions fail silently via `ON CONFLICT(idempotency_key) DO NOTHING` in `repo.insert_notification()` (`backend/app/repo.py:L345`).
3. **Database Indexes (`backend/app/db.py:L144-L149`):**
   - `ix_notif_dec` on `notifications(decision_id)`
   - `ix_notif_rcpt` on `notifications(recipient_id)`
   - `ix_audit_dec` on `audit_logs(decision_id)`
   - `ix_review_dec` on `review_queue(decision_id)`
   - `ix_dec_reverses` on `decisions(reverses_id)`

### 2.2 Connection Lifecycle & Transaction Semantics

- **`connect(path=None) -> sqlite3.Connection` (`backend/app/db.py:L157-L163`):**
  - Path resolves to `os.getenv("DB_PATH", "ripple.db")` via `db_path()` (`backend/app/db.py:L152`).
  - `isolation_level=None`: Disables python `sqlite3` implicit autocommit/transaction wrappers to allow explicit, granular control.
  - `PRAGMA journal_mode=WAL`: Concurrency-safe write-ahead logging (readers do not block writers; writers do not block readers).
  - `PRAGMA foreign_keys=ON`: Enforces referential integrity.
  - `PRAGMA busy_timeout=30000`: 30-second lock retry window.
  - `row_factory = sqlite3.Row`: Returns dictionary-accessible row representations.
- **`tx(conn)` Context Manager (`backend/app/db.py:L167-L180`):**
  - Issues explicit `BEGIN IMMEDIATE`. Acquires a reserved lock immediately, preventing SQLite `SQLITE_BUSY` deadlocks during concurrent multi-step read-write transactions.
  - On exception: Executes `ROLLBACK` (ignoring `OperationalError` if connection already aborted).
  - On clean exit: Executes `COMMIT`.

### 2.3 Repository Function Catalog (`backend/app/repo.py`)

All database interactions flow through thin helper functions in `repo.py`. No business logic or entity synthesis occurs here.

| Function | Lines | SQL Query / Statement | Return Type | Side Effects |
|---|---|---|---|---|
| `now_iso()` | L14–L16 | Python `datetime.now(IST).isoformat()` | `str` | None |
| `load_org_rows(conn, org)` | L22–L44 | `INSERT OR REPLACE INTO employees ... work_items ... dependencies` | `None` | Overwrites org entities |
| `get_employee(conn, emp_id)` | L46–L61 | `SELECT ... FROM employees WHERE employee_id = ?` | `Employee \| None` | None |
| `list_employees(conn)` | L63–L77 | `SELECT ... FROM employees ORDER BY employee_id` | `list[Employee]` | None |
| `list_work_items(conn)` | L79–L96 | `SELECT ... FROM work_items ORDER BY work_id` | `list[WorkItem]` | None |
| `list_dependencies(conn)` | L98–L110 | `SELECT ... FROM dependencies ORDER BY dependent_work_id, prerequisite_work_id` | `list[Dependency]` | None |
| `insert_decision(conn, ...)` | L116–L158 | `INSERT OR REPLACE INTO decisions (...) VALUES (...)` | `None` | Inserts decision record |
| `get_decision(conn, decision_id)` | L160–L164 | `SELECT * FROM decisions WHERE decision_id = ?` | `dict[str, Any] \| None` | None |
| `list_decisions(conn, status, program_id)` | L166–L182 | `SELECT * FROM decisions WHERE 1=1 [AND status=?] [AND program_id=?] ORDER BY timestamp ASC, decision_id ASC` | `list[dict[str, Any]]` | None |
| `update_decision(conn, decision_id, **fields)` | L184–L190 | `UPDATE decisions SET <k>=? WHERE decision_id = ?` | `None` | Mutates decision record |
| `next_id(conn, name, fmt)` | L196–L206 | `INSERT INTO counters (name, value) VALUES (?, 1) ON CONFLICT(name) DO UPDATE SET value = value + 1 RETURNING value` | `str` | Atomic counter increment |
| `append_audit(conn, decision_id, event, actor, detail, ts)` | L212–L225 | `INSERT INTO audit_logs (...) VALUES (...)` | `None` | Appends audit event |
| `list_audit(conn, decision_id)` | L227–L246 | `SELECT ... FROM audit_logs [WHERE decision_id=?] ORDER BY seq ASC` | `list[dict[str, Any]]` | None |
| `save_impact(conn, decision_id, items, excluded)` | L252–L288 | `DELETE FROM decision_impacts; DELETE FROM decision_excluded; INSERT INTO decision_impacts ...` | `None` | Overwrites impact scope |
| `load_impact(conn, decision_id)` | L290–L312 | `SELECT ... FROM decision_impacts WHERE decision_id = ? ORDER BY depth ASC` | `list[ImpactItem]` | None |
| `notification_exists(conn, key)` | L318–L320 | `SELECT 1 FROM notifications WHERE idempotency_key = ? LIMIT 1` | `bool` | None |
| `insert_notification(conn, ...)` | L323–L361 | `INSERT INTO notifications (...) VALUES (...) ON CONFLICT(idempotency_key) DO NOTHING` | `bool` | Inserts notif; returns `True` if inserted |
| `get_notification(conn, notification_id)` | L363–L373 | `SELECT * FROM notifications WHERE notification_id = ?` | `dict[str, Any] \| None` | Unpacks JSON fields |
| `list_notifications(conn, ...)` | L375–L406 | `SELECT * FROM notifications WHERE 1=1 [AND decision_id=?] [AND recipient_id=?] [AND status=?] [AND kind=?] ORDER BY created_at ASC, notification_id ASC` | `list[dict[str, Any]]` | Unpacks JSON fields |
| `update_notification(conn, notification_id, **fields)` | L408–L415 | `UPDATE notifications SET updated_at=?, <k>=? WHERE notification_id = ?` | `None` | Mutates notif record |
| `insert_action_log(conn, ...)` | L417–L432 | `INSERT INTO action_logs (...) VALUES (...)` | `None` | Inserts transition log |
| `insert_review(conn, ...)` | L437–L451 | `INSERT INTO review_queue (...) VALUES (...)` | `None` | Creates review item |
| `list_reviews(conn, state)` | L453–L461 | `SELECT * FROM review_queue [WHERE state=?] ORDER BY created_at ASC` | `list[dict[str, Any]]` | None |

### 2.4 Identifier Generation Strategy (`counters` table)

Identifiers are sequentially generated without race conditions using SQLite 3.35+ `RETURNING` clauses in `next_id(conn, name, fmt)` (`backend/app/repo.py:L196-L206`):
- `decision` sequence: `D{:03d}` → `D001`, `D002`, `D003`...
- `notification` sequence: `N{:04d}` → `N0001`, `N0002`...
- `review` sequence: `R{:04d}` → `R0001`, `R0002`...

---

## 3. Core Domain Models

**Primary Sources:** `backend/app/schemas.py`, `backend/app/core/ingest.py`, `backend/app/engine.py`

### 3.1 Pydantic Model Specifications (`schemas.py`)

All models enforce `extra="forbid"` (`ConfigDict(extra="forbid")`) to prevent schema pollution or unexpected inputs.

#### Entity & Master Models
- **`Employee` (`backend/app/schemas.py:L10-L18`):**
  - `employee_id: str` (e.g. `"E001"`)
  - `team: str` (e.g. `"Executive"`, `"Product"`, `"Legal"`)
  - `role: str` (e.g. `"VP"`, `"Lead"`, `"Engineer"`)
  - `manager_id: str | None = None` (Self-referential hierarchy ID)
  - `clearance: Literal["Internal", "Confidential"]`
- **`WorkItem` (`backend/app/schemas.py:L20-L31`):**
  - `work_id: str` (e.g. `"W001"`)
  - `program_id: str` (e.g. `"P001"`)
  - `deliverable: str` (Deliverable name, distinct per program)
  - `owner_id: str` (Foreign key to `Employee.employee_id`)
  - `team: str`
  - `status: Literal["Open", "Closed"]`
  - `due_date: str` (ISO 8601 string)
  - `visibility: Literal["Internal", "Confidential"]`
- **`Dependency` (`backend/app/schemas.py:L33-L39`):**
  - `dependent_work_id: str`
  - `prerequisite_work_id: str`
  - `relationship: str = "requires"`
- **`Decision` (`backend/app/schemas.py:L41-L54`):**
  - `decision_id: str` (e.g. `"B001"`, `"D001"`)
  - `timestamp: str`
  - `program_id: str`
  - `root_work_id: str`
  - `decider_id: str`
  - `decision_type: str`
  - `status: Literal["Draft", "Approved"]` *(Note: database rows with "Reversed" are mapped to "Approved" during Org reconstruction in `backend/app/services/orgcache.py:L56-L59` to maintain schema conformity)*
  - `visibility: Literal["Internal", "Confidential"]`
  - `reverses_id: str | None = None`
  - `decision_text: str`
- **`Rule` (`backend/app/schemas.py:L56-L61`):**
  - `rule: str` (e.g. `"R1"`)
  - `description: str`

#### Impact & Action Output Models
- **`ImpactItem` (`backend/app/schemas.py:L65-L75`):**
  - `work_id: str`
  - `depth: int` (0 for root, 1 for direct, $\ge 2$ for indirect)
  - `kind: Literal["root", "direct", "indirect"]`
  - `via_work_id: str | None = None` (Immediate prerequisite that triggered discovery)
  - `path: list[str]` (Full path list from root to this item: `["W001", "W002", "W010"]`)
  - `owner_id: str`
  - `work_status: str` (`"Open"` | `"Closed"`)
  - `notify_owner: bool` (`True` if Open, `False` if Closed)
  - `reason: str`
- **`Notification` (`backend/app/schemas.py:L77-L88`):**
  - `notification_id: str`
  - `idempotency_key: str` (SHA-256 string)
  - `decision_id: str`
  - `recipient_id: str`
  - `kind: Literal["action", "correction"]`
  - `work_ids: list[str]` (Open affected work items owned by recipient)
  - `redacted: bool` (Sourced strictly from `content["redacted"]`)
  - `content: dict[str, Any]` (Tailored message and work context)
  - `status: str` (`Pending`, `Acknowledged`, `InProgress`, `Completed`, `Blocked`, `Withdrawn`, `ReviewRequired`)
  - `supersedes_id: str | None = None` (Present on corrections)
- **`DecisionDetail` (`backend/app/schemas.py:L97-L123`):**
  - Full aggregate including `impacts: list[ImpactItem]`, `notifications: list[Notification]`, `audit_events: list[AuditEvent]`, `recipients: list[str]`, `reverses: str | None`, `reversed_by: str | None`, `excluded: list[dict]`, `review_items: list[dict]`, `note: str | None`.
  - `model_post_init`: Sets `self.text = self.decision_text` if `self.text is None`.
- **`DecisionSummary` (`backend/app/schemas.py:L125-L141`):**
  - Lightweight summary returned in list endpoints.

### 3.2 In-Memory Graph Container: `Org` (`backend/app/core/ingest.py:L13-L60`)

The `Org` class encapsulates the organizational network and builds optimized lookup indices during initialization:
- `employees_by_id: dict[str, Employee]`
- `work_items_by_id: dict[str, WorkItem]`
- `dependents_by_prereq: dict[str, list[str]]`: Directed graph mapping `prerequisite_work_id -> [dependent_work_ids]`.
- `prereqs_by_dependent: dict[str, list[str]]`: Reverse lookup mapping `dependent_work_id -> [prerequisite_work_ids]`.
- `decisions_by_id: dict[str, Decision]`

#### Validation Logic (`backend/app/core/ingest.py:L63-L93`)
`validate_org(org) -> list[str]` executes integrity assertions prior to processing:
- Uniqueness of `employee_id`, `work_id`, `decision_id`.
- Referential validity: Every `owner_id`, `decider_id`, `manager_id` exists in `employees_by_id`.
- Referential validity: Every `dependent_work_id` and `prerequisite_work_id` exists in `work_items_by_id`.
- Graph hygiene: Disallows self-referential dependencies (`dependent == prerequisite`).
- Referential validity: Every `reverses_id` references an existing decision.

### 3.3 Dynamic Org Reconstruction: Option (a) (`services/orgcache.py`)

Rather than relying on Excel disk re-reads, `orgcache.get_org(conn)` (`backend/app/services/orgcache.py:L26-L73`) reconstructs `Org` instances directly from SQLite database rows:
- Queries `repo.list_employees(conn)`, `repo.list_work_items(conn)`, `repo.list_dependencies(conn)`, `repo.list_decisions(conn)`.
- **Status Normalization (`backend/app/services/orgcache.py:L56-L59`):** Decisions with `status == "Reversed"` are dynamically normalized to `status="Approved"` during Pydantic `Decision` instantiation to satisfy `Literal["Draft", "Approved"]` validation constraints.
- **Cache Lifecycle (`backend/app/services/orgcache.py:L19-L24`):** Cached under key `(db_path, import_counter)` in `_CACHE`. Invalidated upon `import_workbook` or `reset` via `orgcache.invalidate()`.

---

## 4. Service Layer — Pipeline & Lifecycle

**Primary Sources:** `backend/app/services/pipeline.py`, `backend/app/services/lifecycle.py`, `backend/app/services/messaging.py`

### 4.1 Impact Discovery & Traversal Algorithm (`backend/app/services/pipeline.py:L15-L73`)

`discover_impact(org: Org, root_work_id: str) -> tuple[list[ImpactItem], list[dict]]` implements breadth-first search (BFS) over the directed dependency graph:

```python
# Traversal Invariant (backend/app/services/pipeline.py:L27-L68)
queue = [(root_work_id, 0, None, [root_work_id])] # (work_id, depth, via_id, path)
visited = {root_work_id}
```
1. **Depth Kind Assignment:**
   - Depth 0: `kind = "root"`
   - Depth 1: `kind = "direct"`
   - Depth $\ge 2$: `kind = "indirect"`
2. **Closed Work Item Handling (Rule R3, Ambiguity A2):**
   - If `work_item.status == "Open"`: `notify_owner = True`
   - If `work_item.status == "Closed"`: `notify_owner = False` (Item is traversed to discover downstream dependents, but owner is not notified for this item).
3. **Cycle Safety & Program Scope:**
   - Cycle prevention via `visited` set check (`backend/app/services/pipeline.py:L62`).
   - Downstream dependents are drawn from `org.dependents_by_prereq.get(current_id, [])`.
   - Items not reachable from `root_work_id` are returned in `excluded` list with reason `"Not affected by dependency path"` (`backend/app/services/pipeline.py:L70-L73`).

### 4.2 Recipient Selection & Content Building

- **`select_recipients(org, impact_items) -> dict[str, list[str]]` (`backend/app/services/pipeline.py:L76-L82`):**
  - Groups work items by `owner_id` **only if** `item.notify_owner is True`.
  - Produces a mapping: `recipient_id -> [work_id, ...]`.
- **`build_content(org, decision, recipient_id, work_ids, redacted) -> dict` (`backend/app/services/pipeline.py:L85-L116`):**
  - If `redacted is True`:
    ```json
    {
      "redacted": true,
      "safe_context": "A confidential decision affects the work items listed. Review them with your manager.",
      "items": [{"work_id": "...", "deliverable": "...", "program_id": "...", "due_date": "..."}]
    }
    ```
  - If `redacted is False`:
    ```json
    {
      "redacted": false,
      "decision_type": "...",
      "decision_text": "...",
      "decider_id": "...",
      "root_work_id": "...",
      "items": [...]
    }
    ```

### 4.3 Pipeline Execution: `run_impact_pipeline` (`backend/app/services/pipeline.py:L119-L194`)

Coordinates deterministic impact execution within an existing open transaction:
1. Executes `discover_impact(org, decision["root_work_id"])`.
2. Persists impacts via `repo.save_impact(conn, decision_id, impact_items, excluded)`.
3. Appends audit event: `impact_computed` (`actor=actor`, `detail={"count": len(impact_items)}`).
4. Selects recipients via `select_recipients(org, impact_items)`.
5. For each recipient (ordered by `recipient_id`):
   - Computes redaction status: `is_redacted = not visibility.can_view(recipient_emp, decision["visibility"])`.
   - Generates idempotency key (`backend/app/services/pipeline.py:L157`):
     $$\text{idempotency\_key} = \text{SHA256}(\text{decision\_id} \mid \text{recipient\_id} \mid \text{"action"})$$
   - Renders message text via `messaging.finalize_message(content, guard_tokens)`.
   - Inserts notification via `repo.insert_notification(...)`.
   - Appends audit event: `notification_created` (`detail={"recipient": r_id, "redacted": is_redacted, "kind": "action", "work_ids": w_ids}`).
6. Sets `processed = 1` via `repo.update_decision(conn, decision_id, processed=1)`.

### 4.4 Decision Lifecycle Mutations (`lifecycle.py`)

- **`approve_decision(conn, decision_id, viewer) -> DecisionDetail` (`backend/app/services/lifecycle.py:L14-L51`):**
  - **Authorization Gate:** Checks `viewer.employee_id == d["decider_id"]` OR viewer is the decider's manager (`decider_emp.manager_id == viewer.employee_id`). If unauthorized: raises `ApiError(403, "forbidden")`.
  - **Idempotency:** If `d["status"] == "Approved"` and `d["processed"] == 1`: returns existing detail without mutation.
  - **State Conflict:** If `d["status"] != "Draft"`: raises `ApiError(409, "conflict")`.
  - **Execution:** Updates status to `"Approved"`, audits `approved`, routes to `reversal.apply_reversal` if `decision_type == "Reverse"`, else executes `pipeline.run_impact_pipeline`.
- **`process_decision(conn, decision_id, viewer) -> DecisionDetail` (`backend/app/services/lifecycle.py:L54-L72`):**
  - Used for workbook decisions imported with `status="Approved"` but `processed=0`.
  - If `status == "Draft"`: raises `ApiError(409, "conflict", "Cannot process a Draft decision directly; approve it first")`.
  - Idempotent if already processed.
- **`preview_decision(conn, decision_id, viewer) -> DecisionDetail` (`backend/app/services/lifecycle.py:L161-L196`):**
  - **Read-Only Guarantee:** Executes impact discovery and recipient selection in memory; performs **zero** database writes and creates **zero** audit logs.
  - Sets `note = "Preview only: nothing was sent."`, `notifications = []`, `audit_events = []`.
  - Passes through `visibility.restrict_detail(detail, viewer, org)` before returning.

### 4.5 Confidential Message Guard (`backend/app/services/messaging.py:L8-L34`)

`finalize_message(content, redacted_facts_guard) -> str`:
- Generates default deterministic text:
  - Redacted: `content["safe_context"]`
  - Unredacted: `"{decision_type} affecting work items: {work_ids}."`
- **LLM Polishing Gate:** If `os.getenv("LLM_ENABLED") == "1"`, lazily imports `app.llm.polish.polish_message`.
- **Secret Leak Scan:** If polished string contains any token from `redacted_facts_guard` (case-insensitive substring match): immediately discards polished text and falls back to deterministic safe text (`backend/app/services/messaging.py:L27-L29`).

---

## 5. Service Layer — Reversals & Actions

**Primary Sources:** `backend/app/services/reversal.py`, `backend/app/services/actions.py`, `backend/app/services/review.py`

### 5.1 Reversal Mechanics: Rule R5 (`backend/app/services/reversal.py:L19-L199`)

`apply_reversal(conn, reversal_decision, actor)`:
1. **Target Verification:** Target decision identified by `reversal_decision["reverses_id"]`.
   - If target missing: raises `ApiError(409, "conflict")`.
   - If target status is already `"Reversed"`: idempotent return.
   - If target status is not `"Approved"` or `processed == 0`: raises `ApiError(409, "conflict")`.
2. **Stored-Scope Invariant (Rule R5, Question Q5):**
   - **Never calls `discover_impact`**. Loads target scope via `impact_items = repo.load_impact(conn, target_id)` (`backend/app/services/reversal.py:L49`).
   - Copies identical impacts to reversal decision: `repo.save_impact(conn, rev_id, impact_items, [])`.
   - Audits `impact_computed` (`detail={"count": len(impact_items)}`).
3. **Action Notification Reconciliation (`backend/app/services/reversal.py:L61-L140`):**
   - Iterates existing action notifications of target decision:
     - **If `status == "Pending"`:**
       - Mutates status to `"Withdrawn"`.
       - Logs transition in `action_logs` (`actor="system"`, `note="Reconciled on reversal"`).
       - Audits `action_reconciled` (`from="Pending"`, `to="Withdrawn"`).
     - **If `status in ("Acknowledged", "InProgress", "Completed", "Blocked")`:**
       - Mutates status to `"ReviewRequired"`.
       - Logs transition in `action_logs` (`actor="system"`, `note="Reconciled on reversal: action already started"`).
       - Audits `action_reconciled` (`from=status`, `to="ReviewRequired"`).
       - Inserts review queue item via `repo.insert_review` (`reason="Reversal of <target_id> needs review: <recipient> already <status>"`, `state="Open"`).
       - Audits `reversal_needs_review` (`detail={"notification": nid, "recipient": recipient, "prior_status": status}`).
4. **Correction Notifications (`backend/app/services/reversal.py:L142-L196`):**
   - For every original recipient (preserving original recipient order):
     - Redaction evaluated against reversal's own visibility (`visibility.can_view(recipient_emp, rev_visibility)`).
     - Constructs idempotency key:
       $$\text{idempotency\_key} = \text{SHA256}(\text{rev\_id} \mid \text{r\_id} \mid \text{"correction"})$$
     - Inserts notification with `kind="correction"`, `status="Pending"`, `supersedes_id=original_action["notification_id"]`.
     - Audits `notification_created` (`kind="correction"`).
5. **Terminal State Update:** Updates target decision `status="Reversed"`, reversal decision `processed=1`.

### 5.2 Action Transition State Machine (`backend/app/services/actions.py:L14-L23`)

Enforced by `can_transition(current, target)`:

```
ACTION_TRANSITIONS = {
    "Pending":        {"Acknowledged", "Blocked"},
    "Acknowledged":   {"InProgress", "Blocked"},
    "InProgress":     {"Completed", "Blocked"},
    "Blocked":        {"InProgress"},
    "Completed":      set(),
    "Withdrawn":      set(),
    "ReviewRequired": set(),
}
```

#### Transition Execution: `transition` (`backend/app/services/actions.py:L30-L137`)
- **Caller Guard:** Only the recipient (`viewer.employee_id == notif["recipient_id"]`) can transition their notification. Non-recipients receive `ApiError(403, "forbidden")`.
- **Validation Guard:** If `to_status` not allowed from `current_status`: raises `ApiError(409, "conflict")` detailing `allowed` targets.
- **Review Queue Side Effects:**
  - If `to_status == "Blocked"`: Calls `repo.insert_review` (or `review.open_review`), creating an `Open` review item.
  - If unblocking (`current == "Blocked"` and `to_status == "InProgress"`): Executes `UPDATE review_queue SET state='Resolved', resolved_at=? WHERE notification_id=? AND state='Open'`.
- **Audit Logging:** Emits `acknowledged` (if `to_status == "Acknowledged"`) or `status_changed`.

### 5.3 Review Resolution: `resolve` (`backend/app/services/actions.py:L139-L234`)

Resolves notifications in `"ReviewRequired"` status:
- **Authorization:** Only decider or decider's manager for the decision can resolve (raises `403 forbidden` otherwise).
- **Allowed Actions:**
  - `action == "withdraw"`: Transitions notification to `"Withdrawn"`.
  - `action == "compensated"`: Transitions notification to `"Completed"`.
  - Any other action: Raises `ApiError(400, "bad_request")`.
- **Side Effect:** Automatically marks associated `review_queue` row as `"Resolved"` with timestamp `repo.now_iso()`.

### 5.4 Review Queue Service (`services/review.py`)

- `open_review(conn, decision_id, notification_id, reason) -> dict`: Generates `R{:04d}` ID, inserts `state="Open"`.
- `resolve_review(conn, review_id) -> None`: Updates `state="Resolved"`, sets `resolved_at`.
- `list_reviews(conn, decision_id=None, state=None) -> list[dict]`: Queries rows.
- `build_review_items(conn, decision_id, viewer, org, decision_row) -> list[dict]`:
  - **Visibility Rule:** Visible **only** if viewer is decider or decider's manager **and** viewer clearance satisfies decision visibility (`visibility.can_view`). Un-cleared viewers or peer employees receive `[]`.

---

## 6. Service Layer — Visibility & Admin

**Primary Sources:** `backend/app/services/visibility.py`, `backend/app/services/admin.py`, `backend/app/services/graph.py`

### 6.1 The Single Authority on Redaction: `visibility.py`

Every redaction decision across the platform routes through `backend/app/services/visibility.py`.

```python
CLEARANCE_RANK = {"Internal": 0, "Confidential": 1}

def rank(c: str) -> int:
    return CLEARANCE_RANK.get(c, 0)

def can_view(viewer: Employee, visibility: str) -> bool:
    return rank(viewer.clearance) >= rank(visibility)
```

#### Redaction Functions
1. **`restrict_summary(summary, viewer) -> DecisionSummary` (`backend/app/services/visibility.py:L30-L43`):**
   - If not cleared: `decision_text="Confidential decision"`, `text="Confidential decision"`, `decision_type="Other"`, `decider_id="REDACTED"`, `root_work_id="REDACTED"`.
2. **`restrict_decision(decision, viewer) -> Decision` (`backend/app/services/visibility.py:L45-L57`):**
   - Same field masking applied to core `Decision` schema.
3. **`restrict_detail(detail, viewer, org) -> DecisionDetail` (`backend/app/services/visibility.py:L59-L98`):**
   - If cleared: Returns untouched.
   - If not cleared:
     - `impacts`: Filters to only items owned by viewer; strips graph paths (`path=[item.work_id]`, `via_work_id=None`, `reason="Affected by a confidential decision"`).
     - `notifications`: Filters to only notifications where `recipient_id == viewer.employee_id`.
     - `excluded`: Set to `[]`.
     - `review_items`: Set to `[]`.
     - `recipients`: Set to `[viewer.employee_id]` if viewer owns affected items, else `[]`.
     - `note`: Set to `"Restricted view: confidential decision"`.
4. **`visible_notifications(notifs, decision, viewer, org) -> list[Notification]` (`backend/app/services/visibility.py:L101-L123`):**
   - Deciders and decider managers see all notifications **only if cleared**.
   - All other users (and uncleared deciders) see only notifications where `recipient_id == viewer.employee_id`.
5. **`restrict_audit_event(ev, decision_visibility, viewer) -> AuditEvent` (`backend/app/services/visibility.py:L125-L134`):**
   - If not cleared: Replaces `detail` dict with `{"redacted": True}`.
6. **`restrict_graph(graph, viewer) -> ProgramGraph` (`backend/app/services/visibility.py:L136-L151`):**
   - If `node.visibility` not cleared: Replaces `label` with `"{node.id}: [Restricted]"`, sets `impact_kind = None`.

### 6.2 Admin Service Operations (`services/admin.py`)

- **`split_ids(split: str) -> set[str] | None` (`backend/app/services/admin.py:L22-L42`):**
  - Reads `data/split.json`. Returns set of decision IDs for `"dev"` (48 decisions) or `"holdout"` (12 decisions). Returns `None` for `"all"`.
- **`replay(conn, split="all", actor="system") -> dict` (`backend/app/services/admin.py:L66-L137`):**
  - Processes workbook decisions in deterministic order: `ORDER BY timestamp ASC, decision_id ASC`.
  - For each matching decision:
    - If `status == "Draft"`: Audits `held_no_action` (`actor="system"`). Increments `held_drafts`.
    - If `status == "Approved"`: Calls `reversal.apply_reversal` if reverse decision, else calls `pipeline.run_impact_pipeline`. Increments `processed`.
  - Returns `{"ok": True, "processed": 54, "held_drafts": 6, "split": split}` for `"all"`.
- **`reset(conn) -> dict[str, bool]` (`backend/app/services/admin.py:L140-L150`):**
  - Wipes derived state via `db.reset_derived(conn)`.
  - Deletes user-created decisions (`DELETE FROM decisions WHERE source = 'ui'`).
  - Restores workbook decisions: `UPDATE decisions SET status = imported_status, processed = 0`.
  - Invalidates cache via `orgcache.invalidate()`.
- **`dashboard(conn) -> DashboardCounts` (`backend/app/services/admin.py:L153-L186`):**
  - Computes counts matching `contracts/fixtures/dashboard.json`:
    - `decisions_total`, `decisions_approved`, `decisions_draft`
    - `actions_pending`, `actions_acknowledged`, `actions_in_progress`, `actions_completed`, `actions_withdrawn`
    - `review_required` (count of `review_queue` rows where `state == 'Open'`)
- **`org_summary(conn) -> OrgSummary` (`backend/app/services/admin.py:L189-L208`):**
  - Computes total counts of employees, work items, dependencies, decisions, distinct teams, and distinct programs.

### 6.3 Graph Service (`backend/app/services/graph.py:L11-L85`)

`program_graph(conn, program_id, viewer) -> ProgramGraph`:
- Validates program exists (raises `ApiError(404, "not_found")` if program has 0 work items).
- Constructs `GraphNode` list from program work items.
- Constructs `GraphEdge` list from dependencies between program items:
  - **Edge Direction Invariant:** Source is `prerequisite_work_id`, Target is `dependent_work_id` (`GraphEdge(source=prereq, target=dependent, relationship=rel)`).
- Pipes through `visibility.restrict_graph(graph, viewer)`.

---

## 7. Service Layer — Mock & Auth

**Primary Sources:** `backend/app/services/mock.py`, `backend/app/services/auth.py`, `backend/app/services/importer.py`, `backend/app/services/orgcache.py`

### 7.1 Mock Mode Service: `MOCK_API=1` (`services/mock.py`)

When `os.getenv("MOCK_API") == "1"`, `app/backend/app/main.py:L88-L93` mounts `mock_router` and bypasses SQLite entirely:
- **Fixture Loading:** `fx(name: str) -> Any` reads `contracts/fixtures/{name}` (`backend/app/services/mock.py:L19-L25`).
- **All 22 Contract Endpoints Serviced:** Every route in `API_CONTRACT.md` returns its corresponding fixture.
- **Error Simulation Triggers (`backend/app/services/mock.py:L88-L96`, `backend/app/services/mock.py:L163-L173`):**
  - Decision text containing `"__mock_invalid__"` triggers 409 Conflict.
  - Decision text containing `"__mock_forbidden__"` triggers 403 Forbidden.
  - Notification transition `to == "__mock_invalid__"` triggers 409 Conflict.
  - Notification transition `to == "__mock_forbidden__"` triggers 403 Forbidden.

### 7.2 Authentication & User Directory (`services/auth.py`)

- **Swappable Directory Hook (`backend/app/services/auth.py:L10-L17`):**
  ```python
  _directory_fn = None
  def set_directory(fn): global _directory_fn; _directory_fn = fn
  def get_employee(emp_id: str): return _directory_fn(emp_id) if _directory_fn else None
  ```
  - In real mode: Wired to DB lookup `_db_get_employee(eid)` (`backend/app/main.py:L22-L29`).
  - In mock mode: Wired to in-memory lookup `mock.employees_by_id().get` (`backend/app/main.py:L90`).
- **`require_user` Dependency (`backend/app/services/auth.py:L19-L25`):**
  - Reads header `X-User: <employee_id>`.
  - If header missing or `get_employee(x_user)` returns `None`: raises `ApiError(401, "unauthenticated", f"Unknown viewer {x_user}")`.

### 7.3 Workbook Importer (`services/importer.py`)

`import_workbook(conn, file_bytes=None) -> dict`:
- Resolves bytes from upload or reads `data/PS02_Ripple_Effect.xlsx`.
- Parses workbook into `Org` via `Org.load_from_bytes(file_bytes)` or `Org.load(path)`.
- **Validation Barrier:** Executes `validate_org(org)`. If validation errors exist: raises `ApiError(422, "import_blocked", details={"issues": errors})`.
- **Atomic Import Transaction (`backend/app/services/importer.py:L48-L84`):**
  1. `reset_derived(conn)`: Wipes derived tables.
  2. Clears entity tables (`DELETE FROM employees; DELETE FROM work_items; DELETE FROM dependencies; DELETE FROM decisions`).
  3. Inserts employees, work items, and dependencies via `repo.load_org_rows(conn, org)`.
  4. Inserts 60 workbook decisions with `processed=0`, `source="workbook"`, `imported_status=status`.
  5. Invalidates cache via `orgcache.invalidate()`.
  6. Returns `ImportReport(ok=True, counts={...}, issues=[])`.

---

## 8. API Layer — Endpoint Reference

**Primary Sources:** `backend/app/api/*.py`, `contracts/API_CONTRACT.md`

### 8.1 Auto-Discovery Mechanism (`backend/app/main.py:L101-L108`)

FastAPI routers are automatically discovered and mounted on application startup:
```python
for m in sorted(pkgutil.iter_modules(api_pkg.__path__), key=lambda x: x.name):
    mod = importlib.import_module(f"app.api.{m.name}")
    if hasattr(mod, "public_router"):
        app.include_router(mod.public_router)
    if hasattr(mod, "router"):
        app.include_router(mod.router, dependencies=[Depends(auth.require_user)])
```
- Any router exposed as `public_router` is accessible without authentication.
- Any router exposed as `router` automatically enforces `Depends(auth.require_user)`.

### 8.2 Complete 22-Endpoint Catalog

| Method | Endpoint Path | Auth | Request Body | Response Model | HTTP Status | Fixture Name |
|---|---|---|---|---|---|---|
| `GET` | `/api/health` | Public | None | `{"ok": bool}` | 200 | `health.json` |
| `GET` | `/api/employees` | Public | None | `list[Employee]` | 200 | `employees.json` |
| `GET` | `/api/org/summary` | Authenticated | None | `OrgSummary` | 200 | `org_summary.json` |
| `GET` | `/api/dashboard` | Authenticated | None | `DashboardCounts` | 200 | `dashboard.json` |
| `GET` | `/api/programs/{id}/graph` | Authenticated | None | `ProgramGraph` | 200, 404 | `graph_P008_as_E012.json` |
| `POST` | `/api/decisions` | Authenticated | `CreateDecisionRequest` | `DecisionDetail` | 201, 422 | `decision_create_draft.json` |
| `GET` | `/api/decisions` | Authenticated | Query: `status`, `program_id` | `list[DecisionSummary]` | 200 | `decisions_list.json` |
| `GET` | `/api/decisions/{id}` | Authenticated | None | `DecisionDetail` | 200, 404 | `decision_detail_B008_as_E012.json` |
| `GET` | `/api/decisions/{id}/preview` | Authenticated | None | `DecisionDetail` | 200, 404 | `decision_preview_draft.json` |
| `POST` | `/api/decisions/{id}/approve` | Authenticated | None | `DecisionDetail` | 200, 403, 404, 409 | `decision_approve_response.json` |
| `POST` | `/api/decisions/{id}/process` | Authenticated | None | `DecisionDetail` | 200, 404, 409 | `decision_detail_B001.json` |
| `POST` | `/api/decisions/{id}/reverse` | Authenticated | `ReverseBody(text)` | `DecisionDetail` | 200, 403, 404, 409 | `decision_detail_B010_reversal_E030.json` |
| `POST` | `/api/decisions/{id}/revise` | Authenticated | `ReviseBody` | `DecisionDetail` | 501 | N/A (501 stub) |
| `GET` | `/api/notifications` | Authenticated | Query: `mine`, `decision_id`, `status` | `list[Notification]` | 200 | `notifications_mine_E012.json` |
| `POST` | `/api/notifications/{id}/transition` | Authenticated | `TransitionRequest(to, note)` | `Notification` | 200, 403, 404, 409 | `notification_transition_ack.json` |
| `POST` | `/api/notifications/{id}/resolve` | Authenticated | `ResolveRequest(action, note)` | `Notification` | 200, 400, 403, 404, 409 | `notification_resolve_response.json` |
| `GET` | `/api/audit` | Authenticated | Query: `decision_id`, `limit` | `list[dict]` | 200 | `audit_tail.json` |
| `POST` | `/api/import` | Authenticated | Multipart file (optional) | `ImportReport` | 200, 422 | `import_report_success.json` |
| `POST` | `/api/replay` | Authenticated | `ReplayRequest(split)` | `dict` | 200 | `replay_response.json` |
| `POST` | `/api/reset` | Authenticated | None | `{"ok": bool}` | 200 | `reset_response.json` |
| `POST` | `/api/benchmark/run` | Authenticated | `BenchmarkRunRequest(split)` | `BenchmarkResult` | 200, 501 | `benchmark_dev_result.json` |
| `POST` | `/api/decisions/{id}/explain` *(B3)* | Authenticated | None | `ExplainResponse` | 200, 404, 501 | `explain_response.json` |

---

## 9. Dynamic Variables & Configuration

### 9.1 Environment Variables

| Variable | Type | Default | Valid Values | Where Read | Purpose |
|---|---|---|---|---|---|
| `DB_PATH` | `str` | `"ripple.db"` | Valid filesystem path | `backend/app/db.py:L151` | SQLite database file location |
| `MOCK_API` | `str` | `"0"` | `"0"`, `"1"` | `backend/app/main.py:L88` | Toggles mock fixture mode vs SQLite engine |
| `LLM_ENABLED` | `str` | `"0"` | `"0"`, `"1"` | `backend/app/services/messaging.py:L22` | Enables/disables optional LLM message polishing |
| `LLM_PROVIDER`| `str` | `""` | `""`, `"gemini"`, `"openai"`, `"anthropic"` | `llm/adapter.py` | Selected LLM backend provider |
| `LLM_API_KEY` | `str` | `""` | Any string | `llm/adapter.py` | API secret key for LLM provider |

### 9.2 Enumerated Values & System Constants

- **Clearance Levels (`backend/app/schemas.py:L18`, `backend/app/services/visibility.py:L18`):**
  - `"Internal"`: Rank 0
  - `"Confidential"`: Rank 1
- **Decision Statuses (`backend/app/schemas.py:L50`):**
  - `"Draft"`: Created via UI or workbook; no notifications.
  - `"Approved"`: Finalized and processed; impact delivered.
  - `"Reversed"`: Replaced by reversal decision (terminal).
  - `"Revised"`: Superseded by revision decision.
- **Action Notification Statuses (`backend/app/services/actions.py:L14-L22`):**
  - `"Pending"`: Default state upon delivery.
  - `"Acknowledged"`: Recipient confirmed receipt.
  - `"InProgress"`: Work actively underway.
  - `"Completed"`: Work finished.
  - `"Blocked"`: Work obstructed (triggers `review_queue` entry).
  - `"Withdrawn"`: Cancelled via reversal or review resolution.
  - `"ReviewRequired"`: Active work interrupted by reversal; awaiting decider resolution.
- **Notification Kinds (`backend/app/schemas.py:L82`):**
  - `"action"`: Initial directive for an open work item.
  - `"correction"`: Reversal or modification directive; carries `supersedes_id`.

### 9.3 Runtime-Mutable State Registry

| State / Variable | Type | Initial Value | Mutation Site | Invalidation / Reset Trigger |
|---|---|---|---|---|
| `orgcache._CACHE` | `dict` | `{}` | `orgcache.get_org()` (`backend/app/services/orgcache.py:L70`) | Wiped by `orgcache.invalidate()` on import/reset |
| `orgcache._IMPORT_COUNTER` | `int` | `0` | Incremented in `orgcache.invalidate()` (`backend/app/services/orgcache.py:L22`) | Increments on every DB import or reset |
| `auth._directory_fn` | `Callable` | `None` | `auth.set_directory()` (`backend/app/services/auth.py:L11`) | Set once at startup by `main.py` |
| `counters` table | SQL table | Empty | `repo.next_id()` (`backend/app/repo.py:L199`) | Reset by `db.reset_derived()` |
| `notifications.status` | SQL column | `"Pending"` | `actions.transition()`, `reversal.apply_reversal()`, `actions.resolve()` | Reset by `admin.reset()` |
| `decisions.processed` | SQL column | `0` | `pipeline.run_impact_pipeline()`, `reversal.apply_reversal()` | Reset to `0` by `admin.reset()` |
| `review_queue.state` | SQL column | `"Open"` | `actions.resolve()`, `actions.transition(Blocked->InProgress)` | Reset by `admin.reset()` |

---

## 10. Data Flows (Request → Response)

### Flow 1: Draft Creation (`POST /api/decisions`)

```
Client (X-User: E001)         api/decisions.py          services/decisions.py          repo.py / DB
       │                              │                         │                         │
       ├─ POST /api/decisions ───────▶│                         │                         │
       │  {text, program_id, ...}     ├─ create_decision() ────▶│                         │
       │                              │                         ├─ interp fallback/regex  │
       │                              │                         ├─ validate root/program  │
       │                              │                         ├─ tx(conn) ─────────────▶│
       │                              │                         ├─ next_id("decision") ──▶│ -> D001
       │                              │                         ├─ insert_decision(Draft)▶│
       │                              │                         ├─ append_audit(received)▶│
       │                              │                         ├─ append_audit(validated)│
       │                              │                         ├─ build_detail()         │
       │                              │                         ├─ restrict_detail()      │
       │◀─ 201 Created (Draft) ───────┴─────────────────────────┴─────────────────────────┘
```
1. Caller supplies text and optional structured overrides.
2. `create_decision` runs regex parser (`_interpret_fallback`) or B3 service; validates `root_work_id` belongs to `program_id`.
3. Opens immediate transaction: generates `D%03d` ID, inserts row with `status="Draft"`, `processed=0`.
4. Appends `decision_received` and `interpretation_validated` audit logs.
5. Returns `DecisionDetail` with note `"Draft: no impact analysis or notifications were created."`.

---

### Flow 2: Decision Approval & Impact Pipeline (`POST /api/decisions/{id}/approve`)

```
Client (X-User: E030)         api/decisions.py         services/lifecycle.py         pipeline.py          repo.py / DB
       │                              │                         │                         │                    │
       ├─ POST /{id}/approve ────────▶│                         │                         │                    │
       │                              ├─ approve_decision() ───▶│                         │                    │
       │                              │                         ├─ check decider/manager  │                    │
       │                              │                         ├─ tx(conn) ──────────────┼───────────────────▶│
       │                              │                         ├─ update_decision(Appr) ─┼───────────────────▶│
       │                              │                         ├─ append_audit(approved)─┼───────────────────▶│
       │                              │                         ├─ run_impact_pipeline() ─▶                    │
       │                              │                         │                         ├─ discover_impact() │
       │                              │                         │                         ├─ save_impact() ───▶│
       │                              │                         │                         ├─ append_audit() ──▶│
       │                              │                         │                         ├─ select_recips()   │
       │                              │                         │                         ├─ [For each rcpt]   │
       │                              │                         │                         │  ├─ build_content  │
       │                              │                         │                         │  ├─ finalize_msg   │
       │                              │                         │                         │  ├─ insert_notif ─▶│
       │                              │                         │                         │  └─ append_audit ─▶│
       │                              │                         │                         ├─ processed=1 ─────▶│
       │                              │                         ├─ get_decision_detail() ◀─────────────────────┘
       │◀─ 200 OK (Approved Detail) ──┴─────────────────────────┴─────────────────────────┘
```
1. Caller authorization checked against decider and decider's manager.
2. Status updated to `"Approved"`; audit event `approved` appended.
3. `run_impact_pipeline` discovers reachability via BFS; saves impacts to DB.
4. Generates deterministic SHA-256 idempotency key per recipient; renders messages with secret leak guards.
5. Inserts notifications; sets `processed=1`.
6. Returns full `DecisionDetail`.

---

### Flow 3: Decision Reversal (`POST /api/decisions/{id}/reverse`)

```
Client (X-User: E030)         api/decisions.py         lifecycle.py / reversal.py            repo.py / DB
       │                              │                         │                                  │
       ├─ POST /{id}/reverse ────────▶│                         │                                  │
       │                              ├─ reverse_decision() ───▶│                                  │
       │                              │                         ├─ check authorization             │
       │                              │                         ├─ tx(conn) ──────────────────────▶│
       │                              │                         ├─ insert_decision(Reverse Appr) ─▶│
       │                              │                         ├─ apply_reversal()                │
       │                              │                         │  ├─ load_impact(target_id) ─────▶│ (SAME SCOPE)
       │                              │                         │  ├─ save_impact(rev_id) ────────▶│
       │                              │                         │  ├─ reconcile actions:           │
       │                              │                         │  │   Pending -> Withdrawn ──────▶│
       │                              │                         │  │   Active -> ReviewRequired ──▶│
       │                              │                         │  │   + insert_review() ─────────▶│
       │                              │                         │  ├─ create corrections:          │
       │                              │                         │  │   insert_notification() ─────▶│
       │                              │                         │  ├─ update target=Reversed ─────▶│
       │                              │                         │  └─ update rev processed=1 ─────▶│
       │                              │                         ├─ get_decision_detail(rev_id) ────┤
       │◀─ 200 OK (Reversal Detail) ──┴─────────────────────────┴──────────────────────────────────┘
```
1. Decider/manager authorized; target must be Approved and processed.
2. Creates new Reverse decision (`D%03d`) in `Approved` status.
3. Loads target's stored scope from `decision_impacts` (never runs BFS).
4. Reconciles existing notifications: `Pending → Withdrawn`, active → `ReviewRequired` + review queue row.
5. Inserts correction notifications targeting original recipients with `supersedes_id`.
6. Marks target decision `status="Reversed"`.

---

### Flow 4: Action Status Transition (`POST /api/notifications/{id}/transition`)

```
Client (X-User: E012)         api/notifications.py         services/actions.py                repo.py / DB
       │                              │                            │                               │
       ├─ POST /{id}/transition ─────▶│                            │                               │
       │  {"to": "Acknowledged"}      ├─ transition() ────────────▶│                               │
       │                              │                            ├─ get_notification() ─────────▶│
       │                              │                            ├─ verify viewer == recipient   │
       │                              │                            ├─ can_transition(curr, to)     │
       │                              │                            ├─ tx(conn) ───────────────────▶│
       │                              │                            ├─ update_notification(to) ────▶│
       │                              │                            ├─ insert_action_log() ────────▶│
       │                              │                            ├─ append_audit(acknowledged) ─▶│
       │                              │                            ├─ [If Blocked -> open_review] ─▶│
       │                              │                            ├─ [If InProgress -> resolve_rev]
       │◀─ 200 OK (Updated Notif) ────┴────────────────────────────┴───────────────────────────────┘
```
1. Caller verified as notification owner (`viewer.employee_id == recipient_id`).
2. Validates requested status against `ACTION_TRANSITIONS` table.
3. Appends transition to history; updates status in `notifications`.
4. Writes `action_logs` and `audit_logs`.
5. If transitioning to `Blocked`: opens review item in `review_queue`.
6. If transitioning `Blocked → InProgress`: automatically resolves open review item.

---

### Flow 5: Full Workbook Replay (`POST /api/replay`)

```
Client (X-User: E001)            api/admin.py             services/admin.py                   repo.py / DB
       │                              │                         │                                  │
       ├─ POST /api/replay ──────────▶│                         │                                  │
       │  {"split": "all"}            ├─ replay(split="all") ──▶│                                  │
       │                              │                         ├─ list_decisions(order by ts) ───▶│ (60 rows)
       │                              │                         ├─ [Loop 60 decisions in order]    │
       │                              │                         │  ├─ Draft:                       │
       │                              │                         │  │    append_audit(held_no_action)│
       │                              │                         │  └─ Approved:                    │
       │                              │                         │       if Reverse -> apply_reversal│
       │                              │                         │       else -> run_impact_pipeline │
       │                              │                         ├─ return counts                   │
       │◀─ 200 OK {processed:54,...} ─┴─────────────────────────┴──────────────────────────────────┘
```
1. Reads split partition (`dev`, `holdout`, or `all`).
2. Iterates decisions ordered by `timestamp ASC, decision_id ASC`.
3. Evaluates decisions as actor `"system"`.
4. Drafts generate `held_no_action` audit logs and 0 notifications.
5. Approved decisions run pipeline or reversal reconciliation.
6. Returns aggregate processing metrics.

---

## 11. Testing & Verification

**Primary Sources:** `backend/tests/`, `docs/PROGRESS.md`

### 11.1 Test Suite Topology & Execution

The backend test suite contains **114 passing tests and 2 skipped tests** (0 failures).

```bash
# Execute entire test suite
cd backend && python -m pytest -q
# Output: 114 passed, 2 skipped in 7.64s
```

| Test Module | Test Count | Focus & Invariants Verified |
|---|---|---|
| `test_engine.py` | 13 | Core R1–R5 rules, BFS reachability, cycle safety, closed pass-through, deduplication |
| `test_api_skeleton.py` | 7 | Health, employee listing, auth enforcement, CORS, router auto-discovery |
| `test_api_contract.py` | 26 | Parity of mock and real responses against 23 contract fixtures in `contracts/fixtures/` |
| `test_api_db.py` | 9 | SQLite DDL, WAL pragma, trigger immutability, notification idempotency, atomic import |
| `test_api_visibility.py` | 5 | Pure redaction functions, clearance comparison (Internal vs Confidential) |
| `test_api_decisions.py` | 6 | Decision listing, filtering, 401/404 handling, draft creation, structured overrides |
| `test_api_lifecycle.py` | 11 | Approval authorization (403), idempotency, preview isolation, closed root pass-through |
| `test_api_reversal.py` | 5 | R5 stored scope, reconciliation (Pending→Withdrawn, active→ReviewRequired), UI flow |
| `test_api_actions.py` | 6 | Action transitions, non-recipient 403, review item opening/closing, resolve flow |
| `test_api_admin.py` | 10 | Replay (dev/holdout/all), reset restoration, dashboard/summary fixture parity |
| `test_api_golden.py` | 4 | Ground-truth engine parity across all 54 decisions, reversals, and P008 story |
| `test_api_leaks.py` | 1 | Exhaustive $21 \times 29$ leak sweep (21 Internal employees $\times$ 29 Confidential decisions) |
| `test_api_hardening.py` | 7 | 8-thread concurrency, double-approve idempotency, error envelopes, audit immutability |
| `test_api_review.py` | 6 | Review queue visibility, blocked action lifecycle, LLM disabled gate, 501 revision stub |

### 11.2 Ground-Truth Golden Baseline Numbers

Generated via `helpers_api.engine_baseline()` across all 60 decisions in `data/PS02_Ripple_Effect.xlsx`:
- **Decisions Processed:** 60 total (54 Approved, 6 Draft held with zero notifications).
- **Actions Created:** 202 total (183 Pending, 19 Withdrawn by reversals).
- **Redacted Actions:** 28 action notifications redacted for Internal clearance owners.
- **Corrections Emitted:** 19 correction notifications across 6 reversal chains (5 redacted).
- **Total Redacted Notifications:** $28 + 5 = 33$.
- **Audit Events:** 360 total:
  - `notification_created`: 221 (202 actions + 19 corrections)
  - `decision_received`: 60
  - `impact_computed`: 54
  - `action_reconciled`: 19
  - `held_no_action`: 6

### 11.3 Exhaustive Leak Sweep Invariant (`test_api_leaks.py`)

A full Cartesian product sweep ($21 \times 29 = 609$ checks) asserts that:
- For every employee with `clearance == "Internal"` viewing every decision with `visibility == "Confidential"`:
  - `/api/decisions`: `decision_text` equals `"Confidential decision"`, `decider_id` and `root_work_id` equal `"REDACTED"`.
  - `/api/decisions/{id}`: Peer notifications, review items, and excluded items are empty; graph paths are collapsed to `[work_id]`.
  - `/api/audit`: Audit event `detail` dicts equal `{"redacted": True}`.
  - `/api/programs/{id}/graph`: Deliverable labels equal `"{work_id}: [Restricted]"`.

---

## 12. Extension Points & Seams

**Primary Sources:** `docs/PROGRESS.md`, `docs/CONTRACT_PROPOSAL_revises_id.md`, `README.md`

### 12.1 B3 AI Seams (`backend/app/api/ai.py`)

- **Frozen Calling Signature:** B3's explanation and interpretation engine calls:
  ```python
  get_decision_detail(decision_id: str, viewer_id: str) -> DecisionDetail
  ```
  Defined in `backend/app/services/decisions.py:L25-L35`. Manages its own connection lifecycle, validates `viewer_id`, applies full visibility redaction, and returns the frozen `DecisionDetail` model.
- **Router Integration:** When B3 lands `backend/app/api/ai.py` with `router = APIRouter(...)`, `main.py` auto-discovery will automatically mount it with `X-User` authentication.

### 12.2 B1 Revision Seam (`backend/app/services/revision.py`)

- **Current Status:** `POST /api/decisions/{id}/revise` returns HTTP 501 `not_implemented` (`backend/app/services/revision.py:L11-L22`).
- **Required B1 Core Function:**
  ```python
  plan_revision(org: Org, original_decision: dict, new_root_work_id: str) -> RevisionPlan
  ```
  Once implemented by B1, `services/revision.py` will classify recipients into `keep`, `update`, `withdraw`, and `add`, issuing correction notifications exclusively to changed stakeholders.
- **Contract Evolution Proposal:** See [docs/CONTRACT_PROPOSAL_revises_id.md](file:///docs/CONTRACT_PROPOSAL_revises_id.md) for proposed schema additions (`revises_id`, `revised_by`).

### 12.3 Multi-Tenant Policy Roadmap (Post-MVP)

The codebase isolates policy from mechanism:
- Every table includes a `tenant_id` column (default `"default"`).
- Clearance comparison is dictionary-driven (`CLEARANCE_RANK`), not hardcoded logic.
- BFS traversal supports pluggable edge condition evaluators (`PropagationCondition`).

---

## Appendix A: Dynamic Variable Index

| Variable Name | Type | Scope / File:Line | Mutation Sites | Valid Values / Constraints |
|---|---|---|---|---|
| `db._CACHE` | `dict` | `backend/app/services/orgcache.py:L14` | `backend/app/services/orgcache.py:L70` | In-memory cache of `Org` objects |
| `db._IMPORT_COUNTER` | `int` | `backend/app/services/orgcache.py:L15` | `backend/app/services/orgcache.py:L22` | Monotonically increasing integer |
| `auth._directory_fn` | `Callable` | `backend/app/services/auth.py:L8` | `backend/app/services/auth.py:L11` | Callable `(emp_id) -> Employee \| None` |
| `counters.value` | `int` | SQL `counters` table | `backend/app/repo.py:L199` | Positive integer sequence per counter |
| `decisions.status` | `str` | SQL `decisions` table | `backend/app/services/lifecycle.py:L37`, `backend/app/services/reversal.py:L198` | `'Draft'`, `'Approved'`, `'Reversed'`, `'Revised'` |
| `decisions.processed` | `int` | SQL `decisions` table | `backend/app/services/pipeline.py:L193`, `backend/app/services/reversal.py:L199` | `0` (unprocessed), `1` (processed) |
| `notifications.status` | `str` | SQL `notifications` table | `backend/app/services/actions.py:L74`, `backend/app/services/actions.py:L186`, `backend/app/services/reversal.py:L77`, `backend/app/services/reversal.py:L103` | `'Pending'`, `'Acknowledged'`, `'InProgress'`, `'Completed'`, `'Blocked'`, `'Withdrawn'`, `'ReviewRequired'` |
| `notifications.history` | `list[str]` | SQL `notifications` table | `backend/app/services/actions.py:L69`, `backend/app/services/actions.py:L182`, `backend/app/services/reversal.py:L73`, `backend/app/services/reversal.py:L99` | JSON array of human-readable state transitions |
| `review_queue.state` | `str` | SQL `review_queue` table | `backend/app/services/actions.py:L119`, `backend/app/services/actions.py:L216`, `backend/app/services/review.py:L40` | `'Open'`, `'Resolved'` |
| `review_queue.resolved_at` | `str` | SQL `review_queue` table | `backend/app/services/actions.py:L121`, `backend/app/services/actions.py:L218`, `backend/app/services/review.py:L41` | ISO 8601 timestamp string |

---

## Appendix B: Error Code Index

| HTTP Status | Error Code (`error.code`) | Trigger Condition | Source File:Line |
|---|---|---|---|
| 400 | `"bad_request"` | Missing `reverses_id` in reversal decision | `backend/app/services/reversal.py:L34` |
| 400 | `"bad_request"` | Invalid resolve action (not `withdraw` or `compensated`) | `backend/app/services/actions.py:L179` |
| 400 | `"bad_request"` | Unknown split partition specified in replay | `backend/app/services/admin.py:L39` |
| 401 | `"unauthenticated"` | Missing `X-User` header or unknown employee ID | `backend/app/services/auth.py:L23` |
| 401 | `"unauthenticated"` | Unknown viewer ID passed to `get_decision_detail` | `decisions.py:L31` |
| 403 | `"forbidden"` | Caller is neither decider nor decider's manager on approval | `backend/app/services/lifecycle.py:L27` |
| 403 | `"forbidden"` | Caller is neither decider nor decider's manager on reversal | `backend/app/services/lifecycle.py:L93` |
| 403 | `"forbidden"` | Caller is not notification recipient on transition | `backend/app/services/actions.py:L46` |
| 403 | `"forbidden"` | Caller is neither decider nor manager on review resolution | `backend/app/services/actions.py:L172` |
| 404 | `"not_found"` | Decision ID not found in database | `decisions.py:L40`, `backend/app/services/lifecycle.py:L19` |
| 404 | `"not_found"` | Notification ID not found in database | `backend/app/services/actions.py:L41`, `backend/app/services/actions.py:L150` |
| 404 | `"not_found"` | Program ID has no work items in database | `backend/app/services/graph.py:L23` |
| 409 | `"conflict"` | Processing or approving decision in invalid state | `backend/app/services/lifecycle.py:L34`, `backend/app/services/lifecycle.py:L62` |
| 409 | `"conflict"` | Reversing decision that is not Approved and processed | `backend/app/services/lifecycle.py:L105`, `backend/app/services/reversal.py:L38` |
| 409 | `"conflict"` | Invalid notification state transition | `backend/app/services/actions.py:L57` |
| 409 | `"conflict"` | Resolving notification not in `ReviewRequired` status | `backend/app/services/actions.py:L155` |
| 422 | `"validation_error"` | Root work item does not belong to specified program | `decisions.py:L233` |
| 422 | `"validation_error"` | Target decision in `reverses_id` does not exist | `decisions.py:L242` |
| 422 | `"needs_clarification"`| Decision text lacks program, deliverable, or type | `decisions.py:L223` |
| 422 | `"import_blocked"` | Workbook failed integrity validation checks | `backend/app/services/importer.py:L39` |
| 501 | `"not_implemented"` | Decision revision endpoint called (`plan_revision` missing) | `backend/app/services/revision.py:L16` |
| 501 | `"not_implemented"` | Benchmark runner called without B3 implementation | `backend/app/services/admin.py:L60` |

---

## Appendix C: State Machine Index

### 1. Decision Lifecycle State Machine
```
            ┌───────────────┐
            │     Draft     │
            └───────┬───────┘
                    │ approve (decider / manager)
                    ▼
            ┌───────────────┐
            │   Approved    │◀─────────────────────┐
            └───────┬───────┘                      │
      ┌─────────────┴─────────────┐                │
      │ reverse                   │ revise (stretch)│
      ▼                           ▼                │
┌───────────┐               ┌───────────┐          │
│ Reversed  │ (terminal)    │  Revised  │──────────┘
└───────────┘               └───────────┘
```

### 2. Action Notification State Machine
```
                 ┌───────────────┐
                 │    Pending    │
                 └───────┬───────┘
          ┌──────────────┴──────────────┐
          │ recipient                   │ recipient
          ▼                             ▼
   ┌──────────────┐              ┌──────────────┐
   │ Acknowledged │              │   Blocked    │◀──┐
   └──────┬───────┘              └──────┬───────┘   │
          │ recipient                   │           │
          ▼                             │ recipient │
   ┌──────────────┐                     │ (unblock) │
   │  InProgress  │◀────────────────────┘           │
   └──────┬───────┘                                 │
          │ recipient                               │ recipient
          ├─────────────────────────────────────────┘
          ▼
   ┌──────────────┐
   │  Completed   │ (terminal)
   └──────────────┘

Reconciliation Transitions (System / Reversal):
  Pending                         ──reversal──▶ Withdrawn
  Acknowledged / InProgress /     ──reversal──▶ ReviewRequired ──withdraw──▶ Withdrawn
  Completed / Blocked                                          ──comp'd────▶ Completed
```

### 3. Review Queue State Machine
```
   ┌───────────────┐
   │     Open      │  (Created on: Reversal of active item OR Action Blocked)
   └───────┬───────┘
           │
           │ resolve (decider / manager) OR Action unblocked (Blocked -> InProgress)
           ▼
   ┌───────────────┐
   │   Resolved    │  (terminal; resolved_at recorded)
   └───────────────┘
```

---

## Appendix D: God Node Coverage Verification

| God Node Identifier | Location in Codebase | Reference in this Document | Key Role & Responsibilities |
|---|---|---|---|
| `Employee` | `backend/app/schemas.py:L10` | [§1.3](#13-graphify-knowledge-graph-community-hubs), [§3.1](#31-pydantic-model-specifications-schemaspy), [§7.2](#72-authentication-user-directory-servicesauthpy) | Central domain actor; defines identity, team, role, manager, and clearance rank. |
| `connect()` | `backend/app/db.py:L157` | [§1.3](#13-graphify-knowledge-graph-community-hubs), [§2.2](#22-connection-lifecycle-transaction-semantics) | Database connection factory enforcing WAL mode, busy timeout, and transactions. |
| `Org` | `backend/app/core/ingest.py:L13` | [§1.3](#13-graphify-knowledge-graph-community-hubs), [§3.2](#32-in-memory-graph-container-org-coreingestpyl13-l60), [§3.3](#33-dynamic-org-reconstruction-option-a-servicesorgcachepy) | In-memory graph container with precomputed adjacency indices for fast BFS reachability. |
| `RippleEngine` | `backend/app/engine.py:L23` | [§1.3](#13-graphify-knowledge-graph-community-hubs), [§11.2](#112-ground-truth-golden-baseline-numbers) | Baseline deterministic rule simulator used for golden parity and regression benchmarking. |
| `ApiError` | `backend/app/services/errors.py:L4` | [§1.3](#13-graphify-knowledge-graph-community-hubs), [§7.2](#72-authentication-user-directory-servicesauthpy), [Appendix B](#appendix-b-error-code-index) | Universal application exception carrying HTTP status, error code, message, and details. |
| `create_app()` | `backend/app/main.py:L45` | [§1.3](#13-graphify-knowledge-graph-community-hubs), [§8.1](#81-auto-discovery-mechanism-backendappmainpyl101-l108) | FastAPI application factory wiring CORS, error handlers, seeding, and router auto-discovery. |
| `get_org()` | `backend/app/services/orgcache.py:L26` | [§1.3](#13-graphify-knowledge-graph-community-hubs), [§3.3](#33-dynamic-org-reconstruction-option-a-servicesorgcachepy) | Dynamic cached `Org` builder reconstructing the organization directly from SQLite rows. |
| `apply_reversal()`| `backend/app/services/reversal.py:L19` | [§1.3](#13-graphify-knowledge-graph-community-hubs), [§5.1](#51-reversal-mechanics-rule-r5-servicesreversalpyl19-l199) | Reversal reconciliation engine enforcing Rule R5 stored-scope reuse and status transitions. |

---

## Appendix E: Source File Quick Reference

| Source File | Key Functions / Classes | Document Section |
|---|---|---|
| `backend/app/db.py` | `connect()`, `tx()`, `init_db()`, `reset_derived()`, `db_path()` | [§2.1](#21-database-schema-triggers-invariants), [§2.2](#22-connection-lifecycle-transaction-semantics) |
| `backend/app/repo.py` | `load_org_rows()`, `next_id()`, `insert_notification()`, `save_impact()`, etc. | [§2.3](#23-repository-function-catalog-backendapprepopy), [§2.4](#24-identifier-generation-strategy-counters-table) |
| `backend/app/schemas.py` | `Employee`, `WorkItem`, `Decision`, `ImpactItem`, `Notification`, etc. | [§3.1](#31-pydantic-model-specifications-schemaspy) |
| `backend/app/core/ingest.py` | `Org`, `validate_org()`, `_parse_employees()`, etc. | [§3.2](#32-in-memory-graph-container-org-coreingestpyl13-l60) |
| `backend/app/engine.py` | `RippleEngine` | [§1.3](#13-graphify-knowledge-graph-community-hubs), [§11.2](#112-ground-truth-golden-baseline-numbers) |
| `backend/app/services/pipeline.py` | `discover_impact()`, `select_recipients()`, `build_content()`, `run_impact_pipeline()` | [§4.1](#41-impact-discovery-traversal-algorithm-pipelinepyl15-l73), [§4.2](#42-recipient-selection-content-building), [§4.3](#43-pipeline-execution-run_impact_pipeline-pipelinepyl119-l194) |
| `backend/app/services/lifecycle.py` | `approve_decision()`, `process_decision()`, `preview_decision()`, `reverse_decision()` | [§4.4](#44-decision-lifecycle-mutations-lifecyclepy) |
| `backend/app/services/messaging.py` | `finalize_message()` | [§4.5](#45-confidential-message-guard-messagingpyl8-l34) |
| `backend/app/services/reversal.py` | `apply_reversal()` | [§5.1](#51-reversal-mechanics-rule-r5-servicesreversalpyl19-l199) |
| `backend/app/services/actions.py` | `can_transition()`, `transition()`, `resolve()`, `list_notifications()` | [§5.2](#52-action-transition-state-machine-servicesactionspyl14-l23), [§5.3](#53-review-resolution-resolve-actionspyl139-l234) |
| `backend/app/services/review.py` | `open_review()`, `resolve_review()`, `list_reviews()`, `build_review_items()` | [§5.4](#54-review-queue-service-servicesreviewpy) |
| `backend/app/services/visibility.py`| `rank()`, `can_view()`, `restrict_detail()`, `visible_notifications()`, etc. | [§6.1](#61-the-single-authority-on-redaction-visibilitypy) |
| `backend/app/services/admin.py` | `replay()`, `reset()`, `dashboard()`, `org_summary()`, `split_ids()` | [§6.2](#62-admin-service-operations-servicesadminpy) |
| `backend/app/services/graph.py` | `program_graph()` | [§6.3](#63-graph-service-servicesgraphpyl11-l85) |
| `backend/app/services/auth.py` | `set_directory()`, `get_employee()`, `require_user()` | [§7.2](#72-authentication-user-directory-servicesauthpy) |
| `backend/app/services/importer.py` | `import_workbook()` | [§7.3](#73-workbook-importer-servicesimporterpy) |
| `backend/app/services/orgcache.py` | `get_org()`, `invalidate()` | [§3.3](#33-dynamic-org-reconstruction-option-a-servicesorgcachepy) |
| `backend/app/services/mock.py` | `fx()`, `mock_router` (22 endpoints) | [§7.1](#71-mock-mode-service-mock_api1-servicesmockpy) |
| `backend/app/services/errors.py` | `ApiError`, `error_body()` | [§1.3](#13-graphify-knowledge-graph-community-hubs), [Appendix B](#appendix-b-error-code-index) |
| `backend/app/services/revision.py` | `revise_decision()` | [§12.2](#122-b1-revision-seam-backendappservicesrevisionpy) |
| `backend/app/main.py` | `create_app()`, `_wire_directory()`, `ensure_seeded()` | [§8.1](#81-auto-discovery-mechanism-backendappmainpyl101-l108) |
| `backend/app/split.py` | `make_split()` | [§6.2](#62-admin-service-operations-servicesadminpy) |
| `backend/app/api/admin.py` | `import_data()`, `replay()`, `reset()`, `benchmark_run()` | [§8.2](#82-complete-22-endpoint-catalog) |
| `backend/app/api/audit.py` | `get_audit()` | [§8.2](#82-complete-22-endpoint-catalog) |
| `backend/app/api/decisions.py` | `create_decision()`, `list_decisions()`, `approve_decision()`, `reverse_decision()`, etc. | [§8.2](#82-complete-22-endpoint-catalog) |
| `backend/app/api/notifications.py` | `list_notifications()`, `transition_notification()`, `resolve_notification()` | [§8.2](#82-complete-22-endpoint-catalog) |
| `backend/app/api/org.py` | `health()`, `list_employees()`, `get_org_summary()`, `get_dashboard()`, `get_program_graph()` | [§8.2](#82-complete-22-endpoint-catalog) |
