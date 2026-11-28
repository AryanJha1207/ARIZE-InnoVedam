# Ripple Intelligence — Architecture Specification

> **Principle:** AI interprets · deterministic rules decide and execute · humans resolve uncertainty.

---

## 1. System Topology & Layers

The system is organized as a modular monolith in four strict unidirectional layers:

```
┌────────────────────────────────────────────────────────┐
│                        FastAPI                         │
│   api/ (org, decisions, notifications, audit, admin)   │
└───────────────────────────┬────────────────────────────┘
                            │
┌───────────────────────────▼────────────────────────────┐
│                    Services Layer                      │
│   lifecycle, pipeline, reversal, actions, review,      │
│   visibility, admin, graph, messaging, importer        │
└───────────────────────────┬────────────────────────────┘
                            │
┌───────────────────────────▼────────────────────────────┘
│                   Repository Layer                     │
│   repo.py (thin SQL queries, Pydantic/dict return)     │
└───────────────────────────┬────────────────────────────┘
                            │
┌───────────────────────────▼────────────────────────────┐
│                   Database & State                     │
│   db.py: SQLite (WAL mode, transactions, triggers)     │
└────────────────────────────────────────────────────────┘
```

### 1.1 Layer Responsibilities

1. **API Layer (`backend/app/api/`):**
   - Endpoints accept requests, authenticate caller via `X-User: <employee_id>` header, validate request bodies via Pydantic schemas, and delegate immediately to services.
   - Never contains raw SQL or graph business logic.
2. **Services Layer (`backend/app/services/`):**
   - Implements business logic and policy enforcement.
   - Coordinates transactions, runs BFS traversal, applies redaction, and evaluates transitions.
3. **Repository Layer (`backend/app/repo.py`):**
   - Thin SQL data access helpers returning dicts or frozen Pydantic models.
   - Encapsulates database schema detail and sequential ID generation (`counters` table).
4. **Database Layer (`backend/app/db.py`):**
   - Manages connection lifecycle (`WAL` journal mode, `foreign_keys=ON`, 30s busy timeout).
   - Manages atomic transactions via `with tx(conn):` (`BEGIN IMMEDIATE` / `COMMIT` / `ROLLBACK`).

---

## 2. Trust Boundary (Confidentiality & AI Hard Rule)

The system maintains a strict security perimeter around the Large Language Model (LLM):

1. **LLM Never Sees Full Org Graph:** The LLM never touches employee tables, clearance levels, or full dependency networks.
2. **LLM Never Decides Impact:** Reachability (R2) and recipient selection (R3) are 100% deterministic code.
3. **LLM Never Redacts:** Redaction (R4) is executed **before** optional message drafting. The LLM only sees already-redacted content.
4. **Leak Guard:** `services/messaging.py` enforces a deterministic fallback: if polished text leaks forbidden secret tokens, it is discarded in favor of deterministic safe text.
5. **Offline Capability:** If `LLM_ENABLED=0` or no API key is provided, the entire platform runs deterministically with zero loss of core functionality.

---

## 3. Confidentiality & Redaction Layer (`services/visibility.py`)

`visibility.py` is the **single module** deciding redaction across the entire system:

- **Clearance Hierarchy:** `Internal` (rank 0) < `Confidential` (rank 1).
- **Access Check:** `can_view(viewer, visibility)` evaluates `rank(viewer.clearance) >= rank(visibility)`.
- **Decision Redaction:** Uncleared viewers see `text = "Confidential decision"`, `decision_type = "Other"`, `decider_id = "REDACTED"`, `root_work_id = "REDACTED"`.
- **Detail Redaction:** Only work items owned by the viewer are included (paths collapsed to `[work_id]`, `via = None`); other notifications, excluded items, and review items are emptied.
- **Graph Redaction:** Deliverables on confidential nodes are replaced with `[Restricted]`.
- **Audit Redaction:** Audit events for confidential decisions have `detail = {"redacted": True}` for uncleared viewers.

---

## 4. Lifecycle & State Machines

### 4.1 Decision Lifecycle
```
Draft ──approve──▶ Approved ──revise──▶ Revised ──┐
  │                  │                             ├──▶ Reversed (terminal)
  └─ held_no_action  └───────── reverse ───────────┘
```
- **Draft:** Saved to DB; produces **zero** impact computations or notifications (`held_no_action` audit event).
- **Approved:** Approver must be decider or decider's manager (raises 403 otherwise). Runs deterministic impact pipeline. Idempotent on double-approve.
- **Reversed:** Reverses a target approved decision. Marks target as `Reversed`.
- **Revised:** Modifies scope of an approved decision (returns 501 until B1 `plan_revision` is available).

### 4.2 Action Notification Lifecycle
```
                 ┌───────────────┐
                 │    Pending    │
                 └───────┬───────┘
          ┌──────────────┴──────────────┐
          ▼                             ▼
   ┌──────────────┐              ┌──────────────┐
   │ Acknowledged │              │   Blocked    │◀──┐
   └──────┬───────┘              └──────┬───────┘   │
          ▼                             │           │
   ┌──────────────┐                     │           │
   │  InProgress  │◀────────────────────┘           │
   └──────┬───────┘                                 │
          ├─────────────────────────────────────────┘
          ▼
   ┌──────────────┐
   │  Completed   │
   └──────────────┘
```
- **Transitions (Recipient only):**
  - `Pending` → `Acknowledged`, `Blocked`
  - `Acknowledged` → `InProgress`, `Blocked`
  - `InProgress` → `Completed`, `Blocked`
  - `Blocked` → `InProgress` (unblocks; automatically resolves associated review item)
- **Reconciliation Transitions (System / Reversal):**
  - `Pending` → `Withdrawn` (untouched actions cancelled)
  - `Acknowledged` / `InProgress` / `Completed` / `Blocked` → `ReviewRequired` (work already in-flight; opens item in `review_queue`)
- **Review Resolution (Decider or Decider's Manager only):**
  - `ReviewRequired` + `action="withdraw"` → `Withdrawn`
  - `ReviewRequired` + `action="compensated"` → `Completed`

---

## 5. Reversal Stored-Scope Rule (R5)

When a reversal decision (`reverses_id = T`) is processed:
1. **Never Recomputes Impact:** Reversals **never** run graph BFS traversal. They load stored `decision_impacts` from target `T`.
2. **Reconciles Prior Notifications:** Prior actions of `T` are updated (`Pending → Withdrawn`, active → `ReviewRequired` with review item).
3. **Emits Correction Notifications:** Exactly one correction notification per original recipient in original recipient order, redacted using the reversal's own visibility.
4. **Idempotency:** Replaying a reversal is a no-op if the target is already `Reversed`.

---

## 6. Audit Immutability & Persistence Mechanics

- **SQLite WAL Mode:** Concurrency-safe write-ahead logging with `BEGIN IMMEDIATE` transactions.
- **Append-Only Triggers:** SQLite triggers `audit_no_update` and `audit_no_delete` raise an error on any attempt to mutate or delete existing `audit_logs` rows.
- **Reset Mechanics:** `admin.reset()` wipes derived state and cleanly drops/recreates `audit_logs` table schema and triggers, restoring workbook decisions to unprocessed state.
- **Idempotency:** `notifications.idempotency_key` has a `UNIQUE` constraint preventing duplicate notifications across retries or replays.
