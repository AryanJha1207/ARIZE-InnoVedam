# Ripple Intelligence — Implementation Plan & Project Context

[![Open Live App](https://img.shields.io/badge/Open%20Live%20App-arize--xi.vercel.app-0f172a?style=for-the-badge&logo=vercel&logoColor=white)](https://arize-xi.vercel.app)

**INNOVEDAM 2026 · PS-02 "The Ripple Effect" (Decision Intelligence)**
One-line definition: *Ripple Intelligence turns approved business decisions into explainable impact analysis and controlled, trackable actions — so the right people know what to change, without disturbing or exposing information to everyone else.*

> **Principle:** AI interprets · deterministic rules decide and execute · humans resolve uncertainty.

This README is the single source of truth for building the MVP. It is based on the **actual participant workbook** (`data/PS02_Ripple_Effect.xlsx`), which has now been inspected. Several assumptions in the earlier `context.md` turned out to be wrong or unnecessary; those are called out in §3.

<!-- B2-RUN-GUIDE:START -->
## Quick Start Run Guide

**Prerequisites:** Python 3.11+, Node.js 18+

```bash
make setup               # install Python & frontend dependencies
cp .env.example .env     # configure environment variables
make dev                 # start backend (:8000) and frontend (:5173) concurrently
```

- **Run in Mock Mode:** `make mock` (serves fixtures offline; frontend with `VITE_USE_MOCKS=1`)
- **Run Tests:** `make test` (backend pytest test suite) or `make smoke` (HTTP curl smoke test)
- **Seed Demo Data:** `make import-replay` (loads workbook and replays decisions) or use the UI Admin screen
- **Full Demo Runbook:** Follow [docs/DEMO_RUNBOOK.md](docs/DEMO_RUNBOOK.md) for a 6-minute guided walkthrough

### Environment Variables (`.env`)
| Variable | Default | Purpose |
|---|---|---|
| `MOCK_API` | `0` | Set `1` to run mock API router against contract fixtures |
| `LLM_ENABLED` | `0` | Set `1` to enable LLM message polishing (optional; demo works offline) |
| `LLM_PROVIDER` | `""` | Optional LLM provider (`gemini`, `openai`, `anthropic`) |
| `LLM_API_KEY` | `""` | API key for LLM provider (not required when `LLM_ENABLED=0`) |
| `DB_PATH` | `ripple.db`| SQLite database file path |
<!-- B2-RUN-GUIDE:END -->

---

## Project Knowledge Graph

The codebase has been analyzed and converted into a connected, queryable knowledge graph using the **graphify** tool. This graph captures meaningful relationships between modules, functions, classes, APIs, database tables, components, and dependencies.

### Graph Location
- **Interactive HTML visualization**: `graphify-out/graph.html` (open in browser)
- **GraphRAG-ready JSON**: `graphify-out/graph.json` (668 nodes, 1970 edges, 26 communities)
- **Audit report**: `graphify-out/GRAPH_REPORT.md` (community hubs, god nodes, surprising connections, import cycles)

### Quick Preview
The graph reveals 26 architectural communities including:
- **Core domain**: `Employee`, `Org`, `DecisionDetail`, `AuditEvent`, `BenchmarkResult`
- **API layer**: `api/decisions.py`, `api/admin.py`, `api/notifications.py`
- **Services**: `lifecycle.py`, `pipeline.py`, `reversal.py`, `actions.py`, `admin.py`, `graph.py`
- **Database**: `db.py`, `repo.py`, `connect()`, `tx()`
- **Testing**: `test_api_*.py`, `test_engine.py`, `conftest.py`

**God nodes** (most connected - core abstractions):
1. `Employee` (72 edges) - central domain entity
2. `connect()` (64 edges) - database connection factory
3. `Org` (52 edges) - organization model from workbook
4. `RippleEngine` (36 edges) - deterministic rule engine
5. `ApiError` (35 edges) - standard error envelope
6. `create_app()` (35 edges) - FastAPI factory
7. `get_org()` (27 edges) - cached org accessor
8. `apply_reversal()` (27 edges) - R5 reversal execution

### Querying the Graph

```bash
# Shortest path between two concepts
python3 -m graphify path "Employee" "RippleEngine"

# Plain-language explanation of a node
python3 -m graphify explain "RippleEngine"

# BFS traversal for broad context
python3 -m graphify query "How does approval trigger notifications?"

# DFS for specific path tracing
python3 -m graphify query "Show me the reversal flow" --dfs
```

### Regenerating the Graph

```bash
# Full rebuild (code-only, no LLM key needed)
python3 -m graphify . --code-only

# Incremental update after code changes (no API cost)
python3 -m graphify update .

# Re-cluster only (regenerate communities + report)
python3 -m graphify cluster-only .

# Generate GraphML for Gephi/yEd
python3 -m graphify export graphml . --out graphify-out/graph.graphml

# Generate SVG for embedding
python3 -m graphify export svg . --out graphify-out/graph.svg
```

### Auto-update on Commit
Install the git hook to auto-rebuild the graph after every commit:
```bash
graphify hook install
```

### Notes
- The graph was built in `--code-only` mode (AST extraction only, no LLM API key required)
- 93% of edges are EXTRACTED from source code, 7% are INFERRED (avg confidence 0.94)
- Built from commit: `036ba74d` (run `git rev-parse HEAD` to check freshness)
- Run `python3 -m graphify update .` after code changes to keep the graph current


---

## 0. What is already in this folder

| Path | What it is |
|---|---|
| `data/PS02_Ripple_Effect.xlsx` | The participant dataset (unmodified). |
| `backend/app/engine.py` | **Working reference implementation** of the deterministic core: ingestion + validation, impact discovery, recipient selection, redaction, notifications, idempotency, reversal reconciliation, audit log. |
| `backend/tests/test_engine.py` | 12 passing pytest tests (split leakage check plus draft, transitive, direction, closed items, redaction, idempotency, reversal, cycles, dangling refs). Run: `cd backend && python -m pytest -q`. |
| `backend/app/split.py` + `data/split.json` | Leakage-safe 80/20 split of the 60 decisions (48 dev / 12 holdout), seeded and reproducible (§10.3). |
| `README.md` | This plan. |

The engine is the part of the system that scores marks, so it is built and verified first. The API, database, LLM layer and UI described below are the remaining build, in the order given in §13.

---

## 1. Problem and scope

When a business decision is made inside one team, people in other teams who own dependent work are often not told — or everyone is told and the real signal drowns. The system must answer: **when a decision changes, who is affected, what work must change, and who actually needs to know?**

Official functional minimums:

1. **Decision intake** — accept finalized decisions; do not act on drafts.
2. **Impact discovery** — direct and indirect affected work and people.
3. **Targeted action** — communicate to the right people only.
4. **Governance** — redact confidential context; track acknowledgement / pending.
5. **Reversals** — withdraw or revise dependent actions when a decision changes.

Out of scope for the MVP: multi-tenant configuration, real email/Slack delivery, SSO, real-time infra. These are in the upgrade roadmap (§12), and the MVP is deliberately structured so they slot in without rewrites.

---

## 2. The dataset — verified facts

Sheets: `Readme`, `Employees` (30), `Work_Items` (120), `Dependencies` (132), `Decisions` (60), `Rules` (5). Fictional data; IST timestamps; blanks mean unknown/not applicable (there are in fact no unexpected blanks).

### 2.1 Schemas

| Sheet | Columns |
|---|---|
| Employees | `employee_id, team, role, manager_id, clearance` |
| Work_Items | `work_id, program_id, deliverable, owner_id, team, status, due_date, visibility` |
| Dependencies | `dependent_work_id, prerequisite_work_id, relationship` (always `requires`) |
| Decisions | `decision_id, timestamp, program_id, root_work_id, decider_id, decision_type, status, visibility, reverses_id, decision_text` |
| Rules | `rule, description` |

### 2.2 The five rules (verbatim intent)

| # | Rule | Meaning for the build |
|---|---|---|
| R1 | Only approved decisions trigger actions. | Draft → store + audit only. |
| R2 | Follow prerequisite → dependent transitively; include root. | Reachability from `root_work_id`, root included. |
| R3 | Notify distinct owners of open affected work; traverse closed work but do not notify its owner for that item. | Closed items are *pass-through*: they stay in the impact set (so their downstream is found) but generate no notification for their owner. One notification per distinct owner. |
| R4 | Confidential decisions are redacted for Internal clearance; provide safe action context. | Recipient clearance < decision visibility ⇒ strip decision content, keep only an actionable safe message. |
| R5 | Reversals withdraw/review actions of the referenced decision using the same affected scope. | Reversal does not recompute from scratch; it reuses the original decision's scope. |

### 2.3 Measured properties of the data

| Property | Finding | Consequence |
|---|---|---|
| Edge direction | `dependent` **requires** `prerequisite` ⇒ impact flows **prerequisite → dependent** | Build the graph as `prereq → dependent`. Never bidirectional. |
| Graph shape | 120 nodes, 132 edges, **DAG (no cycles)**, **no cross-program edges**, no self/duplicate edges | Impact never leaves the decision's program in this data. Cycle-guard still implemented (visited set) for unseen data. |
| Edge conditions | **None.** Dependencies have no condition column; R2 is unconditional | The "propagation condition" idea in `context.md` has no data source. See §3. |
| Referential integrity | No orphan work/employee/decider refs | Still validate on ingest (jury data may differ). |
| Program layout | Every program has exactly 10 work items with distinct deliverables (Scope, Build, QA, Launch assets, Sales enablement, Support training, Budget, Contract, Delivery, Security review) | `(program_id, deliverable)` uniquely identifies a work item — enables text → root resolution. |
| Work status | 111 Open, 9 Closed. 6 closed items have downstream dependents (W040, W058, W067, W094, W103, W112) | The "traverse closed" rule genuinely matters (e.g. B004, B012, B022, B023). |
| Visibility | Work: 84 Internal / 36 Confidential. Decisions: 31 Internal / 29 Confidential | — |
| Clearance | Internal: 21 employees; Confidential: Finance, Legal, Security (9) | Confidential-visibility work is owned only by Confidential-clearance staff (0 mismatches). |
| Decisions | 60 total: **54 Approved, 6 Draft**; 6 are `Reverse` decisions (B010, B020, B030, B040, B050, B060), each referencing an *Approved* decision with the same root and visibility | Draft handling and reversal are each exercised several times. |
| Decider | In all 60 decisions the decider **owns the root work item** (same team) | See ambiguity A1 (§11). |
| Impact size | 2–8 work items per decision (mean 4.6), longest chain `W001→W002→W010→W004→W005` | Small graph; correctness over performance. |
| Decision text | Templated: `"<Type>: <Deliverable> for program NN; <instruction>."` | Deterministic parser first, LLM fallback (§7). |

### 2.4 Reference results from the engine (all 60 decisions, in timestamp order)

- 54 approved decisions processed, 6 drafts held with **zero** notifications.
- 202 action notifications created in total (183 still Pending, 19 Withdrawn by reversals); 28 of them redacted (Confidential decision × Internal-clearance owner).
- 6 reversals: 19 original notifications withdrawn, 19 correction notifications to exactly the same recipients (5 of them redacted). Total redacted messages: 33.
- 335 audit events.

These numbers are reproducible with `RippleEngine(Org.load(...)).run_all()` and are a useful regression baseline.

---

## 3. Corrections to `context.md` (important)

| `context.md` assumption | Reality in the workbook | Decision |
|---|---|---|
| Dependencies carry "propagation conditions" evaluated against the decision change (e.g. only date changes propagate). | No such field. R2 says follow transitively, unconditionally. Decision text carries no old/new values or dates. | Implement **R2 literally**. Keep a **pluggable `PropagationCondition` hook** (default: always true) so a future dataset/tenant can add conditions. Do **not** invent conditions. |
| "Uncertain / review-required" impact class from insufficient rule data. | Rules fully determine the result for this dataset. | Keep the class for structural problems only (missing refs, reversal of a non-approved/unknown decision, ambiguous text). |
| LLM extracts old/new value, dates, constraints. | Decisions are templated; the useful structured fields (`root_work_id`, `decision_type`, `visibility`, `status`) already exist as columns. | LLM is **optional**: parse columns → regex on text → LLM only for free-text input that regex cannot resolve. |
| Notification recipients are "affected responsible employees subject to access rules". | R3 defines recipients precisely: distinct owners of *Open* affected items. | Recipient = owners of open items; closed-item owners excluded for that item. |
| Reversal = re-run impact discovery on the new state. | R5: reversal uses the **same affected scope** as the referenced decision. | Reuse stored scope of the referenced decision. Re-running is only a consistency check. |
| Manager-escalation, department-level routing. | Not in the rules. `manager_id` exists but no rule uses it. | Not used in MVP; reserved as a future policy (§12). |

---

## 4. Architecture

Modular monolith (24-hour build). No brokers, microservices, or agent frameworks.

```
┌──────────────┐   REST/JSON   ┌────────────────────────────────────────────────────┐
│ React + Vite │ ────────────▶ │ FastAPI                                            │
│ 5 screens    │ ◀──────────── │  ├─ api/           routers, auth-lite (X-User)     │
└──────────────┘               │  ├─ ingest/        xlsx → validate → SQLite         │
                               │  ├─ interpret/     parser → (optional) LLM → Pydantic│
                               │  ├─ lifecycle/     state machine, approval gate     │
                               │  ├─ impact/        graph + traversal (NetworkX/BFS) │
                               │  ├─ policy/        recipients, clearance, redaction │
                               │  ├─ actions/       notifications, ack, status       │
                               │  ├─ reconcile/     reversal/revision                │
                               │  ├─ audit/         append-only log                  │
                               │  └─ llm/           provider adapter + fallback      │
                               └──────────────────────────┬─────────────────────────┘
                                                          ▼
                                                      SQLite
```

**Stack:** React + Vite + React Flow · Python 3.11 + FastAPI · SQLite (SQLAlchemy or plain `sqlite3`) · pandas/openpyxl (ingest) · NetworkX (optional; BFS is already implemented with stdlib) · Pydantic v2 · pytest · one LLM via a thin adapter.

**Trust boundary (hard rule):** the LLM sees only (a) the user's decision text for interpretation and (b) recipient-permitted content for message drafting. It never sees the full org graph, never selects recipients, never touches state.

---

## 5. Data model (SQLite)

Source IDs are preserved verbatim for traceability against the jury keys. `tenant_id` is included now (constant `"default"`) so v2 multi-tenancy needs no migration.

```sql
-- Imported (read-mostly)
employees(tenant_id, employee_id PK, team, role, manager_id, clearance)
work_items(tenant_id, work_id PK, program_id, deliverable, owner_id FK, team, status, due_date, visibility)
dependencies(tenant_id, dependent_work_id FK, prerequisite_work_id FK, relationship, PRIMARY KEY(dependent_work_id, prerequisite_work_id))
rules(tenant_id, rule_id PK, description)

-- Decisions
decisions(tenant_id, decision_id PK, ts, program_id, root_work_id FK, decider_id FK,
          decision_type, status CHECK(status IN ('Draft','Approved','Revised','Reversed')),
          visibility, reverses_id FK NULL, decision_text, source TEXT /*workbook|ui*/ ,
          interpretation_json TEXT /*validated Pydantic dump*/ )
decision_impacts(decision_id FK, work_id FK, depth, kind /*root|direct|indirect*/, via_work_id,
                 path_json, owner_id, work_status, notify_owner BOOL, reason TEXT,
                 PRIMARY KEY(decision_id, work_id))

-- Actions
notifications(notification_id PK, idempotency_key UNIQUE, decision_id FK, recipient_id FK,
              kind /*action|correction*/, work_ids_json, redacted BOOL,
              content_json, delivery_state, status /*Pending|Acknowledged|InProgress|Completed|Blocked|Withdrawn|ReviewRequired*/,
              supersedes_id FK NULL, created_at, updated_at)
action_logs(log_id PK, notification_id FK, from_status, to_status, actor_id, note, ts)

-- Governance
audit_logs(seq PK AUTOINCREMENT, ts, decision_id, event, actor, detail_json)   -- append-only (no UPDATE/DELETE)
review_queue(review_id PK, decision_id, reason, detail_json, state /*Open|Resolved*/, resolved_by, ts)
```

Notes
- `idempotency_key = sha256(decision_id | recipient_id | kind)` → re-processing is a no-op.
- `audit_logs` is append-only (enforce with triggers that `RAISE(ABORT)` on UPDATE/DELETE).
- `decision_impacts` is stored at processing time so reversals reuse the **same scope** (R5) even if the graph later changes.

---

## 6. Deterministic core (algorithms)

### 6.1 Ingestion & validation
1. Read the six sheets; trim strings; normalise `NaN → NULL`.
2. Validate: unique IDs; every `owner_id`, `manager_id`, `decider_id` exists; every dependency endpoint exists; no self-edges; `reverses_id` references an existing, earlier decision; `status ∈ {Draft, Approved}` (extendable); visibility/clearance ∈ known set.
3. Violations become `ingest_issues` (blocking vs warning); the app refuses to run on blocking issues and shows them.
4. Detect cycles (report; traversal stays safe).

### 6.2 Impact discovery (R2, R3)
```
graph:  prerequisite -> dependent          (from Dependencies.dependent_work_id requires prerequisite_work_id)
BFS from root_work_id; visited set (cycle-safe); root included at depth 0
kind  = root | direct (depth 1) | indirect (depth ≥ 2)
notify_owner = (work.status == 'Open')       # R3: closed items are traversed, not notified
reason = "indirect: W002 -> W010 -> W004 -> W005"   # stored for the Impact Explorer
```
Anything *not* reached is **unaffected**; the explorer shows the rest of the program greyed out with reason "no dependency path from root". Items with data problems go to `review_queue`.

Extension hook (not used in MVP): `PropagationCondition(edge, decision) -> bool | Unknown`; `Unknown` → review queue.

### 6.3 Recipient selection (R3)
`recipients = distinct(owner_id for affected items where status == Open)`; each recipient gets **one** notification listing only *their* items. Affected work ≠ responsible stakeholders ≠ recipients — three separate tables/steps.

### 6.4 Policy & redaction (R4)
```
allowed = rank(recipient.clearance) >= rank(decision.visibility)      # Internal=0 < Confidential=1
allowed  -> full content: decision type, text, decider, own items
!allowed -> {redacted: true, own items (id, deliverable, program, due date),
             safe_context: "A confidential decision affects the work items listed. Review them with your manager."}
```
Also guard at item level: never show a recipient an item whose `visibility` exceeds their clearance (no such case in this data; the guard is cheap and covers unseen data). Redaction happens **in backend code before** any LLM drafting; the LLM only receives the already-redacted payload.

### 6.5 Lifecycle (R1)
```
Draft ──approve──▶ Approved ──revise──▶ Revised ──┐
   │                  │                            ├──▶ Reversed (terminal)
   └─ no actions      └───────── reverse ──────────┘
```
Only a deterministic `approve(decision_id, actor)` call (actor must be the decider or their manager — policy-configurable) moves Draft→Approved. A draft is saved, audited (`held_no_action`) and produces **zero** notifications. Workbook decisions arrive with their status already set; UI-submitted decisions arrive as Draft.

### 6.6 Reversal / revision (R5)
For decision `R` with `reverses_id = T`:
1. Load `T`'s stored `decision_impacts` (same scope).
2. If `T` is unknown/not Approved → no-op + `review_queue` entry (nothing to withdraw).
3. For each action notification of `T`:
   - `Pending` (untouched) → `Withdrawn`.
   - `Acknowledged / InProgress / Completed` → `ReviewRequired` (a human decides on a **compensating action**; completed work is never silently erased).
4. Send a `correction` notification to each affected recipient (same redaction rules, using `R`'s visibility).
5. Mark `T` as `Reversed`; link `R → T`; write audit events. Nothing is deleted.

`Revised` (new decision text on the same root, not in the dataset but in the brief): recompute scope, diff old/new sets, → keep / update / withdraw / add, send corrections only to recipients whose action changed.

### 6.7 Action tracking
Allowed transitions (enforced server-side, each logged with actor + timestamp):
`Pending → Acknowledged → InProgress → Completed`; `* → Blocked` (with note); `Pending|Acknowledged|InProgress → Withdrawn | ReviewRequired` by reconciliation only. A recipient can act only on their own notifications.

### 6.8 Audit
Append-only events: `decision_received`, `interpretation_validated`, `held_no_action`, `approved`, `impact_computed` (with per-item explanations), `notification_created` (recipient + redacted flag), `acknowledged`, `status_changed`, `action_reconciled`, `reversal_needs_review`. Each carries decision_id, actor, timestamp, detail.

---

## 7. Interpretation layer (LLM-optional)

Pipeline for a submitted decision (tiered, cheapest/most reliable first):

1. **Structured input** (workbook or form fields): use columns directly.
2. **Template parser:** `^(?P<type>[A-Za-z ]+): (?P<deliverable>.+?) for program (?P<n>\d+); (?P<instruction>.+)\.$` → `program_id = f"P{int(n):03d}"`, resolve `(program_id, deliverable)` → `root_work_id` (unique in this data). For `Reverse`, extract the referenced `B###`.
3. **LLM fallback** for free text the parser cannot resolve. Output validated with Pydantic:

```python
class Interpretation(BaseModel):
    decision_type: Literal["Budget revision","Reschedule","Cancel","Suspend","Scope change","Reverse","Other"]
    program_id: str | None
    root_work_id: str | None
    deliverable: str | None
    reverses_id: str | None
    instruction: str | None
    confidentiality_hint: Literal["Internal","Confidential","Unknown"]
    missing: list[str]          # fields the model could not determine
    confidence: float
```
Any `missing` or an unresolvable root → the API returns a **clarification request** (never a guess). Candidate roots proposed by the LLM must be **verified against `work_items`** by code. Without an LLM key the system keeps working via tiers 1–2 plus a structured form.

LLM also (optional, after policy): drafts recipient-specific wording from the permitted payload, and writes plain-language explanations of an impact path/audit summary. A deterministic template is the fallback for every LLM call, so demos never depend on the network.

**Hard boundary** — the LLM must not: approve drafts; invent/modify dependencies; choose the impact set or recipients; bypass redaction; change lifecycle state; present an uncertain result as confirmed.

---

## 8. API (FastAPI)

| Method & path | Purpose |
|---|---|
| `POST /api/import` | Load/reload workbook; returns validation report. |
| `GET /api/org/summary` | Counts, teams, programs. |
| `GET /api/work-items/{id}` / `GET /api/graph?program=P001` | Node/edge data for React Flow. |
| `POST /api/decisions` | Submit text/structured decision → interpretation (+ clarification questions). Stored as Draft. |
| `POST /api/decisions/{id}/approve` | Draft → Approved; triggers impact + notifications (idempotent). |
| `POST /api/decisions/{id}/reverse` | Create reversal decision referencing `{id}`; reconciles. |
| `POST /api/decisions/{id}/revise` | Revision flow. |
| `GET /api/decisions` / `GET /api/decisions/{id}` | List / detail incl. impact + exclusions + recipients. |
| `GET /api/me/notifications` | Recipient's own (already redacted) notifications. |
| `POST /api/notifications/{id}/transition` | `{to: Acknowledged\|InProgress\|Completed\|Blocked, note}`. |
| `GET /api/audit?decision_id=` | Audit stream. |
| `POST /api/benchmark/run` | Run all decisions (or jury file) and score P/R/F1. |
| `POST /api/reset` | Clear derived state for demo reruns. |

Auth for MVP: `X-User: E0xx` header selects an acting employee (drives clearance, "my notifications"). Real auth is a v2 item.

---

## 9. Frontend (five screens)

1. **Dashboard** — counts: decisions by status, pending / acknowledged / in-progress / completed actions, review-required.
2. **Decision Analysis** — text box + structured preview, clarification prompts, Draft→Approve button, "draft produced 0 actions" banner.
3. **Impact Explorer** — React Flow graph for the program: root highlighted, direct/indirect coloured, closed items dashed ("traversed, owner not notified"), unaffected greyed; click a node → reason path + owner. Tab for "excluded items and why".
4. **Action Centre** — "view as" employee switcher; the recipient sees only their own (possibly redacted) notifications with Acknowledge/Start/Complete/Block; manager view of progress.
5. **Audit History** — filterable timeline incl. reversal links (B010 ⟶ B008), redaction events.

Design priority: correct, legible flow over polish.

---

## 10. Testing & scoring

### 10.1 Test matrix (✔ = already covered by `backend/tests/test_engine.py`)

| Case | Status |
|---|---|
| Approved decision produces notifications | ✔ |
| Draft produces none | ✔ |
| Direct + indirect (transitive, path recorded) | ✔ |
| Direction not bidirectional (root's prerequisites not affected) | ✔ |
| Closed item traversed, owner not notified, downstream still notified | ✔ |
| Distinct-owner dedupe (one notification for E006 across W002+W003) | ✔ |
| Confidential decision: Internal redacted / Confidential full | ✔ |
| Idempotent reprocessing | ✔ |
| Reversal withdraws same scope; recipients equal | ✔ |
| Reversal after action in progress → ReviewRequired | ✔ |
| Cycle safety | ✔ |
| Dangling reference rejected | ✔ |
| Reversal of unknown/draft target → review queue | to add |
| Closed *root* (B028, B031) | to add |
| Ambiguous / missing text → clarification | to add (with interpreter) |
| API-level tests (approval gate, forbidden transition, acting on others' notifications) | to add |
| Revised decision diff | to add |

### 10.2 Benchmark (10 marks) mapping

| Marks | Criterion | Where it is earned |
|---|---|---|
| 3 | Affected stakeholder accuracy | R3 recipients (owners of open affected items) |
| 2 | Indirect impact discovery | R2 transitive BFS incl. through closed items |
| 2 | Relevant action communication | One notification per distinct owner, own items only |
| 2 | Reversal & draft handling | R1 gate; R5 same-scope withdraw/review |
| 1 | Confidentiality / efficiency | R4 redaction; no notifications to unrelated staff |

Jury test: 12 unseen decisions, sequential (reversals reference earlier ones). Implement `benchmark.py` that runs a decisions file in timestamp order and computes P/R/F1 for (a) affected work set, (b) recipient set, plus checks on redaction and action status. **Keep the engine sequential and stateful** so a reversal can find its target.

Be ready for unseen data to differ in: `reverses_id` pointing to a draft, a reversal of a reversal, a closed root, a root in a different team than the decider, new decision types, free-text only (no `root_work_id`).


### 10.3 Training, data split and evaluation protocol (80/20)

**What is there to "train"?** Nothing in the core. Impact discovery, recipients, redaction, lifecycle, reversal and audit are deterministic rules (R1–R5), so there are no weights, no fitting, and no model that learns from the workbook. The data must **never be used to fine-tune a model or to hard-code answers** (e.g. a lookup table of decision → recipients); that would fail on the 12 unseen jury decisions. The 80/20 split is therefore used for **development vs. held-out evaluation**, in three places only:

1. **Interpreter** (§7): regex/templates and any LLM prompt or few-shot examples are written and tuned on the **dev** decisions only.
2. **Policy choices** (§11, e.g. A1 "notify the decider?", A3 safe-context wording): decided and fixed on dev + the rules text, then frozen.
3. **Regression tests/benchmark**: the holdout is run **once**, as a final check, with a fresh engine state (like the jury run).

**What is split — and what is not**

| Data | Split? | Why |
|---|---|---|
| Decisions (60) | **Yes: 48 dev / 12 holdout** | Matches the size of the jury's 12 unseen decisions. |
| Employees, Work_Items, Dependencies, Rules | **No, shared** | This is the organisation (the environment), not samples. Impact on a decision needs the whole graph. |

**Split unit = reversal chain.** A reversal and the decision it reverses (R5) always land on the same side (6 chains: B008/B010, B019/B020, B029/B030, B039/B040, B049/B050, B059/B060). Splitting a pair would break the reversal test. A random row-level 80/20 split would do exactly that, so do not use one.

**Reproducible and stratified.** `cd backend && python -m app.split` (seed 2026) writes `data/split.json` and enforces holdout constraints: at least one Draft, one reversal chain, three Confidential, three Internal and one decision whose impact traverses a closed item. Current holdout (12): `B004 B014 B016 B022 B028 B031 B034 B035 B039 B040 B052 B054`. It includes the reversal chain B039→B040, the draft B054, and both closed-root cases (B028, B031), which are the hardest cases in the data. To change the split, change the seed or constraints and commit the regenerated `split.json`; do not edit it by hand.

**Protocol**
1. Develop and tune only against `dev` decisions.
2. Freeze code, prompts and policy flags (tag the commit).
3. Run the holdout once, sequentially (timestamp order), on a fresh engine. Report affected-set and recipient-set precision/recall/F1, redaction correctness, and action status (Pending/Withdrawn/ReviewRequired).
4. Any change after step 3 means the holdout is burned. Say so, or re-split with a new seed.
5. The final submission/demo runs on **all 60** (the split is a development tool, not a limit on the product).

**Honest limits of the evaluation**
- The workbook contains **no expected-answer keys**; those are jury-only. Without them, "accuracy" on the holdout can only mean agreement with an independently derived expected result, not true accuracy. To keep this meaningful, `benchmark.py` must compute expected results with a **separate oracle** (`oracle.py`: plain reachability + owner filtering written directly from the rules text, not by calling `engine.py`) and compare. A misreading of the rules copied into both would still pass, so also keep the hand-checked cases in §10.1.
- The decision text is templated, so interpreter accuracy on the data is trivially ~100%. Test the interpreter on **paraphrased** and **incomplete** inputs (written by the team from dev decisions) to show the clarification path and the LLM fallback actually work. Those cases are test fixtures, not training data.
- 12 decisions is a small sample; report counts alongside percentages.

---

## 11. Ambiguities & decisions (flag to the jury / verify)

| # | Ambiguity | MVP decision | Switch |
|---|---|---|---|
| A1 | The decider owns the root in all 60 decisions, so strict R3 notifies the decider about their own decision when the root is Open (52 of 54 approved). | Follow R3 literally (root included, owner notified). | `policy.notify_decider_if_owner` flag; flip if jury keys exclude the decider. |
| A2 | Closed root (B028, B031): root is traversed but its owner not notified. | Literal R3. | — |
| A3 | What is "safe action context" in R4? | Own work items (id, deliverable, program, due date) + generic review instruction; **no** decision type, text, decider or other people's items. | Template in policy config. |
| A4 | Reversal recipients under R5 ("same affected scope"). | Same recipient set as the original (open-item owners), including those who never acknowledged. | — |
| A5 | Redaction on a reversal. | Use the reversal's own visibility (equal to the target's in all 6 cases). | — |
| A6 | Item status is a snapshot, not per-time. | Use status as imported; recorded in `decision_impacts` at processing time. | — |
| A7 | `Revised` status exists in the brief but not in the data. | Implemented as diff-and-reconcile; untested against jury data. | — |
| A8 | The official problem-statement PDF was not attached (only `context.md` and the workbook). | Plan follows the workbook README + rules. | Re-check against the PDF if available. |
| A9 | The jury's 12 decisions may come as free text without `root_work_id`. | Template parser resolves `(program, deliverable)` → root; LLM fallback; else clarification request. | §7 |

---

## 12. Scalability roadmap (post-MVP — not built now, designed for now)

The requirement: different institutions / newcomers have **different policies**. The MVP isolates policy from mechanism so this becomes configuration, not code changes.

**Seams already in the MVP**
- `tenant_id` on every table (constant `default`).
- Rules R1–R5 implemented as **named, separate policy functions** (`approval_gate`, `traversal`, `recipient_selector`, `redaction`, `reversal_scope`) rather than inlined logic.
- Clearance ranks (`Internal<Confidential`) come from a table/dict, not `if` statements.
- Importer maps columns through an explicit **schema-mapping layer** (source column → canonical field).
- LLM behind an adapter; deterministic fallback everywhere.

**v2 — Policy as data**
- Policy bundle per tenant (YAML/JSON, versioned, validated): approval roles, clearance ladder, traversal rules (unconditional vs conditional edges, edge-type allow-list), closed-item behaviour, recipient strategy (owners only / + managers / + teams), redaction templates, reversal strategy.
- Rule engine for edge conditions (`decision_type in [...]`, `field changed`, expression language), returning `True/False/Unknown`.
- Policy simulator: "what would this decision do under policy X?" + diff between policy versions.

**v3 — Platform**
- Multi-tenant Postgres (row-level security), per-tenant import mappings and connectors (Jira/Asana/HRIS/ERP) replacing Excel.
- Real delivery channels (email/Slack/Teams) with delivery state & retries; outbox pattern + queue.
- SSO/RBAC, approval workflows, SLAs and escalation via `manager_id`.
- Incremental graph updates, large-graph performance (graph DB or indexed closure), event sourcing for audit.
- Policy authoring UI, analytics (noise reduction, time-to-acknowledge), onboarding wizard for new institutions.

**Rule for the 24-hour build:** do not build any of the above; do not hard-code anything that would make it impossible (e.g. no clearance strings scattered through code, no Excel column names outside the importer).

---

## 13. Build plan (24 hours)

| Block | Work | Done? |
|---|---|---|
| 1 | Inspect workbook (README, schemas, rules, direction, cycles, integrity) | ✔ |
| 2 | Deterministic core: ingest, impact, recipients, redaction, notifications, reversal, audit, tests | ✔ (`engine.py`) |
| 3 | SQLite persistence + repository layer; append-only audit triggers; idempotency via UNIQUE key | |
| 4 | FastAPI routers + header-based acting user; state-transition guard | |
| 5 | Interpretation: template parser → Pydantic → clarification flow; LLM adapter + fallback | |
| 6 | Benchmark runner with independent oracle (P/R/F1, redaction, action-status), dev/holdout protocol (§10.3); extra tests from §10.1 | split ✔ |
| 7 | Frontend: Decision Analysis → Impact Explorer (React Flow) → Action Centre → Dashboard → Audit | |
| 8 | Demo hardening: reset endpoint, seeded scenario, README run instructions | |

Suggested repo layout:
```
ripple/
├─ README.md
├─ data/{PS02_Ripple_Effect.xlsx, split.json}
├─ backend/
│  ├─ app/{main.py, db.py, ingest.py, engine.py, split.py, interpret.py, policy.py, llm.py, audit.py, benchmark.py, oracle.py}
│  └─ tests/
└─ frontend/ (Vite + React: pages/{Dashboard,Decision,Impact,Actions,Audit}.tsx)
```

Run what exists today:
```bash
cd backend
pip install pandas openpyxl pytest
python -m pytest -q
python - <<'PY'
from app.engine import Org, RippleEngine
e = RippleEngine(Org.load("../data/PS02_Ripple_Effect.xlsx")).run_all()
print(len(e.notifications), "notifications,", len(e.audit), "audit events")
PY
```

---

## 14. Demo script (one continuous story)

Use program **P008** (confidential suspend → reversal; exercises R1, R2, R3, R4, R5):

1. Submit "Suspend: Security review for program 08; move milestone by 5 working days." → interpreted: root `W080`, type Suspend, Confidential → stored as **Draft**, "0 actions created".
2. Approve (B008). Impact Explorer: `W080 → W074 → W075, W076`; **W076 is Closed** → traversed, owner not notified; the other 6 items of P008 greyed with "no dependency path".
3. Recipients: E030 (Security, Confidential clearance → full text), E012 and E015 (Internal → redacted safe message). Nobody else in the company is notified.
4. Act as E012: acknowledge. Act as E015: leave pending. Act as E030: acknowledge → in progress.
5. Submit the reversal (B010 reverses B008). Same scope: E015's untouched action → **Withdrawn**; E012's acknowledged and E030's in-progress actions → **ReviewRequired** (compensating action); correction messages go to the same three people, redacted the same way.
6. Audit History shows the whole chain, with the original decision and all events preserved.

---

## 15. Key design principles

- Dependencies are task-level, not department-level; reachability, not "every Finance task".
- A dependency is *not* automatically an impact in general — but in this dataset R2 makes it so; keep the condition hook for other institutions.
- Direct and indirect impacts both matter; explain every included/excluded item.
- Affected work ≠ responsible stakeholder ≠ notification recipient.
- Enforce confidentiality in the backend, before any LLM sees content.
- Uncertainty goes to humans (review queue); never invented.
- Preserve history: reversals add events and compensating actions, never deletions.
- Deterministic and testable against expected keys; never fit to the workbook (no memorised answers, holdout untouched until the final run).


---

## 16. Interactive Demo Workflow & Local Python Fallback

### Permitted Demo Accounts (Password: `ripple`)

| Employee ID | Email | Team | Role | Clearance |
| :--- | :--- | :--- | :--- | :--- |
| `E001` | `e001@ripple.local` | Product | Manager | Internal |
| `E002` | `e002@ripple.local` | Product | Specialist | Internal |
| `E004` | `e004@ripple.local` | Engineering | Manager | Internal |
| `E012` | `e012@ripple.local` | Marketing | Associate | Internal |
| `E030` | `e030@ripple.local` | Security | Associate | Confidential |

### End-to-End Presentation Flow

1. Sign in as **`E001`** (`ripple`), introduce `/overview`, then open `/decisions`.
2. Under **DEMO SCENARIOS**, click **Load Demo Decision** on **Cross-Team Delivery Change** (`P-DEMO` / `WDEMO-01`).
3. Click **Save as Draft** (0 notifications created), **Preview impact**, then **Approve** (generates grouped `Pending` notifications for **`E002`** and **`E012`**; `WDEMO-05` owned by `E030` is `Closed` and excluded under Rule R3).
4. Sign out and log in as **`E002`**, open `/notifications`, click the new notification (records `viewed_at` without changing status), and click **Acknowledge**.
5. Repeat for **`E012`**.
6. Sign back in as **`E001`**, open `/impact-explorer` for the approved decision, and click the Product/Marketing nodes to verify `Viewed: Yes` and `Action: Acknowledged` from persisted records.

### Local Python Fallback

If notifications need to be seeded or verified locally:

```bash
python3 scripts/seed_demo_notifications.py
# Or with local HTTP bridge for VITE_USE_MOCKS=1:
python3 scripts/seed_demo_notifications.py --serve-bridge
```
