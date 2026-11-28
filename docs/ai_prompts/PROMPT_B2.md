# INSTRUCTIONS TO THE AI ASSISTANT

You are the AI pair-programmer for **Backend 2 — Persistence, API, Lifecycle & Integration** on a 5-person hackathon team building *Ripple Intelligence* (INNOVEDAM 2026, PS-02). Everything you need is in this document: the challenge, the verified dataset facts and business rules, the architecture, the frozen API contract, the file-ownership map and your role brief.

How to work:
1. Read the whole document first. Then restate in 5 bullets what you will build first (your role's earliest deliverables) and wait for the user's go-ahead only if something is ambiguous; otherwise start.
2. **Edit only the files your role owns.** If a task needs a change in someone else's file, do not make it: write a short note for the user to send to the owner.
3. Never change the contract (schemas.py, types.ts, API_CONTRACT.md, fixtures) on your own. If you believe it is wrong, say so and propose the exact diff.
4. The business rules R1–R5 and the verified dataset facts are authoritative. Do not invent dependency conditions, do not hard-code workbook answers, never un-redact confidential data, and never let an LLM decide impact, recipients or approval.
5. Write tests with your code and run them (`cd backend && python -m pytest -q` / `cd frontend && npm run build`). Work in small, mergeable steps; keep `main` runnable.
6. If the user's repo is available, read the real files before editing (this document describes them; the repo wins on details). If it is not available, ask the user to paste the specific files you need.
7. Be concise in explanations; put the effort into correct, tested code.

---

# SHARED CONTEXT — Ripple Intelligence (INNOVEDAM 2026 · PS-02 "The Ripple Effect")

*Every team member and every AI assistant gets this file. It is self-contained. Read it fully before doing anything.*

## 1. The challenge (official brief)

**PS-02 / Challenge brief — "The Ripple Effect"** · 24 hours · open technology stack · intermediate to advanced.

**Illustrative scenario.** A product owner postpones a launch. Engineering must revise delivery, marketing must move scheduled assets, and sales and support must update downstream commitments. A confidential budget decision might also require an action from a person who should not see the underlying financial details. Conceptual flow: *Decision (Product launch, approved delay)* → *direct impact* (Engineering: revise schedule; Marketing: reschedule assets) → *indirect impact* (Support: update readiness; Sales: update promises). "Route relevant context only; log acknowledgement and reversal." The diagram is conceptual; teams are not required to follow that architecture.

**Official problem statement.** *Design and develop a technology-driven system that enables organizations to identify, understand and manage the downstream consequences of business decisions across interconnected teams and individuals. Determine affected stakeholders, responsibilities and operational consequences, facilitate relevant timely communication, minimize unnecessary disclosure and support accountable coordinated action when decisions are approved or reversed.*

**Track boundary.** Focus on **human responsibilities after a business decision** — *not* software outage prediction and *not* historical knowledge search.

**Expected solution — functional minimums**

| Capability | Expected demonstration |
|---|---|
| Decision intake | Accept and interpret finalized business decisions; avoid acting on drafts. |
| Impact discovery | Identify direct and indirect affected work and responsible people. |
| Targeted action | Communicate relevant consequences without notifying unrelated staff. |
| Governance | Redact confidential context; track acknowledgement or pending action. |
| Reversals | Withdraw or revise dependent actions when a decision changes. |

**Levels.** *Entry level:* rule-based task traversal, targeted in-app notifications and an action log. *Advanced:* context-aware reasoning, dynamic impact analysis and feedback-driven coordination.

**Jury test (unseen).** 12 unseen decisions (approved, draft and reversed) with expected impact/recipient keys. The jury compares our recipient and work-item sets with the key, and inspects **redacted content and action status**. Tested **sequentially** so reversal references exist.

**Benchmark — 10 marks:** affected stakeholder accuracy **3** · indirect impact discovery **2** · relevant action communication **2** · reversal and draft handling **2** · confidentiality / notification efficiency **1**.

## 2. What we are building

**Ripple Intelligence** — a decision-impact management system. When a business decision is approved, it finds the affected work (direct + indirect), maps it to responsible people, sends each person **only** what they need (redacting confidential context per clearance), tracks acknowledgement/progress, and when a decision is reversed it withdraws/reviews the dependent actions while keeping a full audit history.

> **AI interprets · deterministic rules decide and execute · humans resolve uncertainty.**

## 3. The dataset (workbook `data/PS02_Ripple_Effect.xlsx`) — VERIFIED FACTS

Sheets: `Readme`, `Employees`(30), `Work_Items`(120), `Dependencies`(132), `Decisions`(60), `Rules`(5). Fictional data. Blanks = unknown/not applicable. Timestamps are ISO local (IST).

| Sheet | Columns |
|---|---|
| Employees | `employee_id, team, role, manager_id, clearance` |
| Work_Items | `work_id, program_id, deliverable, owner_id, team, status, due_date, visibility` |
| Dependencies | `dependent_work_id, prerequisite_work_id, relationship` (always `requires`) |
| Decisions | `decision_id, timestamp, program_id, root_work_id, decider_id, decision_type, status, visibility, reverses_id, decision_text` |
| Rules | `rule, description` |

**The five rules (the law of this project):**
- **R1** Only approved decisions trigger actions.
- **R2** Follow prerequisite → dependent transitively; include root.
- **R3** Notify distinct owners of open affected work; traverse closed work but do not notify its owner for that item.
- **R4** Confidential decisions are redacted for Internal clearance; provide safe action context.
- **R5** Reversals withdraw/review actions of the referenced decision using the same affected scope.

**Measured properties**
- Edge direction: row `(dependent=W002, prerequisite=W001)` means W002 requires W001, so **impact flows W001 → W002**. Never bidirectional.
- Graph: 120 nodes, 132 edges, a **DAG** (no cycles), **no edges across programs**, no self/duplicate edges, no orphan references. Each of the 12 programs has exactly 10 work items with distinct deliverables: Scope, Build, QA, Launch assets, Sales enablement, Support training, Budget, Contract, Delivery, Security review → `(program_id, deliverable)` uniquely identifies a work item.
- **No condition column on edges.** The earlier idea of "propagation conditions" has no data; R2 is unconditional. Keep a hook for conditions in v2, but do not invent any.
- Work: 111 Open, 9 Closed (6 closed items have downstream dependents: W040, W058, W067, W094, W103, W112 — so "traverse closed" matters). Work visibility: 84 Internal / 36 Confidential.
- Employees: 10 teams × 3 (Manager, Specialist, Associate). Clearance: Internal 21; **Confidential = Finance, Legal, Security (9)**. Confidential-visibility work is owned only by Confidential-clearance staff.
- Decisions: 60 = **54 Approved + 6 Draft**; visibility 31 Internal / 29 Confidential; types: Budget revision 17, Suspend 12, Reschedule 11, Scope change 8, Cancel 6, Reverse 6. The 6 `Reverse` decisions (B010→B008, B020→B019, B030→B029, B040→B039, B050→B049, B060→B059) each reference an Approved decision with the same root and visibility. In all 60, the decider owns the root work item.
- `decision_text` is templated: `"<Type>: <Deliverable> for program NN; <instruction>."` (e.g. `Suspend: Security review for program 08; move milestone by 5 working days.`); program NN ↔ `P0NN`.
- Impact size 2–8 items per decision (mean 4.6); longest chain `W001→W002→W010→W004→W005`.

**Reference results (engine over all 60, in timestamp order):** 54 approved processed, 6 drafts held with zero notifications; 202 action notifications (183 Pending, 19 Withdrawn by reversals); 28 redacted; 6 reversals → 19 corrections to the same recipients (5 redacted); 33 redacted messages in total; 335 audit events. Use as a regression baseline.

## 4. Design decisions & known ambiguities (do not re-litigate without telling the integrator)

- **A1** The decider owns the root in every decision, so literal R3 notifies the decider about their own decision when the root is Open (52/54). We follow R3 literally; switch: `PolicyConfig.notify_decider_if_owner`.
- **A2** Closed root (B028, B031): root traversed, its owner not notified (literal R3).
- **A3** "Safe action context" (R4) = the recipient's own items (id, deliverable, program, due date) + a generic instruction; **no** decision type, text, decider, root, or other people's items.
- **A4** Reversal recipients = same recipient set as the original (R5 "same affected scope"), including people who never acknowledged.
- **A5** Reversal redaction uses the reversal's own visibility (equal to the target's in all 6 cases).
- **A6** Item `status` is a snapshot as imported (no history). Impact is stored at processing time so reversals reuse the same scope.
- **A9** The jury's 12 decisions may arrive as free text without `root_work_id` → template parser resolves `(program, deliverable)`; LLM fallback; else a clarification question — never a guess.
- The problem-statement PDF's remaining pages (industry background) were not reviewed; nothing in the pages above contradicts the workbook.

## 5. Architecture

Modular monolith, **no** microservices/brokers/agent frameworks.

```
React+Vite (5 screens) ──REST/JSON──▶ FastAPI ──▶ SQLite
                                        ├─ app/core/       PURE deterministic rules (B1)         no DB/HTTP/LLM
                                        ├─ app/db,repo,api/ persistence + routers + lifecycle (B2)
                                        ├─ app/interpret/, llm/, benchmark/  language + evaluation (B3)
                                        └─ app/schemas.py  THE CONTRACT (B2 owns; frozen)
```
Stack: Python 3.11, FastAPI, Pydantic v2, SQLite (stdlib `sqlite3` or SQLAlchemy), pandas/openpyxl (ingest only), pytest · React 18 + Vite + TypeScript, React Flow (`@xyflow/react`), plain CSS/Tailwind (F1 decides once), fetch-based client.

**Trust boundary:** the LLM sees only (a) the user's decision text for interpretation, (b) already-redacted recipient content for optional rewording/explanations. It never sees the org graph, never picks recipients, never changes state, never un-redacts.
**LLM is optional**: every LLM call has a deterministic fallback; the demo must work with no API key and no network.

## 6. What exists in the repo right now (already built and tested)

- `backend/app/core/` — ingest (`Org.load`, `validate_org`), `discover_impact` (BFS, cycle-safe), `excluded_items`, `select_recipients`, `build_content` (redaction), `render_message`, `reconcile_status`, `ACTION_TRANSITIONS`. 
- `backend/app/engine.py` — in-memory reference orchestrator (process/reverse/run_all, idempotent). **Semantics reference for B2's DB version.**
- `backend/app/schemas.py` — the contract (Pydantic). `frontend/src/types.ts` mirrors it.
- `backend/app/interpret/service.py` — working template parser stub (60/60 workbook decisions resolve). `llm/polish.py`, `llm/explain.py`, `benchmark/run.py` — stubs with frozen signatures.
- `backend/app/split.py` + `data/split.json` — 80/20 split: 48 dev / 12 holdout decisions, reversal chains kept together. **Holdout is run once, at the end.**
- `contracts/` — `API_CONTRACT.md`, `schemas.json`, `fixtures/*.json` (23 real example payloads).
- `backend/tests/test_engine.py`, `test_split.py` — 13 passing tests. Run: `cd backend && python -m pytest -q`.

## 7. Teamwork rules (how 5 people + 5 AI assistants avoid conflicts)

1. **Ownership by directory** (full map in §8). Edit only files you own. Need a change in someone else's area? Open an issue/PR comment for the owner — do not edit it.
2. **Contract first.** `schemas.py`, `types.ts`, `API_CONTRACT.md`, `fixtures/` are frozen. Build against them. Changes go through a PR approved by B2 + F1 that updates all four together.
3. **Backend stubs with frozen signatures** let you work without waiting (see §6 and your role brief). Frontend works against `fixtures/` (mock mode) until the API is live; the API serves fixtures within the first hour.
4. **Branches:** `main` is always runnable. Work on `be1/*`, `be2/*`, `be3/*`, `fe1/*`, `fe2/*`; small PRs; rebase on `main` before opening; at least one other reviewer for anything touching a seam. Never force-push `main`.
5. **Tests:** each owner ships tests with their code. CI-equivalent before merging: `cd backend && python -m pytest -q` and `cd frontend && npm run build`.
6. **No hard-coded answers:** never encode workbook-specific results (decision→recipients tables). The holdout split must stay untouched until the final run.
7. **Never** copy confidential content into logs, prompts, or client-side state beyond what the API returned for that viewer.
8. When uncertain about semantics: the **Rules sheet + this document win**; if still unclear, record it as a review item/ambiguity and ask the integrator (B2) — do not guess silently.

## 8. Ownership map (no overlap)

| Area | Owner |
|---|---|
| `data/` (read-only), `backend/app/core/**`, `backend/app/engine.py`, `backend/tests/test_core_*.py`, `tests/test_engine.py` | **B1** |
| `backend/app/schemas.py`, `backend/app/db.py`, `repo.py`, `services/**`, `main.py`, `api/{org,decisions,notifications,audit,admin}.py`, `contracts/**`, `tools/make_fixtures.py`, `backend/tests/test_api_*.py`, `docs/`, repo setup/README | **B2** (integrator) |
| `backend/app/interpret/**`, `llm/**`, `benchmark/**`, `split.py`, `api/ai.py`, `backend/tests/test_split.py`, `test_interpret_*.py`, `test_benchmark_*.py` | **B3** |
| `frontend/` scaffold, `src/{main,App,router,theme,types}`, `src/api/**`, `src/state/**`, `src/components/common/**`, `src/pages/{Dashboard,Decision,Audit,Admin}/**` | **F1** |
| `frontend/src/pages/{Impact,Actions}/**`, `src/components/{graph,actions}/**` | **F2** |


---

# API CONTRACT

# API Contract (v1, frozen at hour 1)

Source of truth for shapes: `backend/app/schemas.py` (Pydantic) · TypeScript mirror: `frontend/src/types.ts` · JSON Schema: `contracts/schemas.json` · **Example payloads for every endpoint: `contracts/fixtures/*.json`** (generated from the real engine and validated against the schemas; regenerate with `cd backend && python ../tools/make_fixtures.py`).

Rule: **a payload shape or endpoint change needs a PR that updates schemas.py + types.ts + this file + fixtures together, approved by B2 (backend owner) and F1 (frontend owner).** Nobody changes a shape silently.

Base URL `http://localhost:8000`. All bodies JSON. CORS open for `http://localhost:5173`.

## 1. Conventions

- **Acting user:** header `X-User: E012` on every request except `GET /api/health` and `GET /api/employees`. Missing/unknown → `401 unauthenticated`. The server derives the viewer's *clearance* from the employee record. (MVP auth-lite; real auth is v2.)
- **Errors:** HTTP status + body `ErrorResponse` `{error:{code,message,details}}`. Codes: `unauthenticated` 401, `forbidden` 403, `not_found` 404, `invalid_transition` 409, `needs_clarification` 422, `validation_error` 422, `conflict` 409 (e.g. already approved), `import_blocked` 422.
- **IDs:** workbook decisions `B001…B060`; UI-created decisions `D001…`; notifications `N0001…`. Work items `W001…`, employees `E001…`, programs `P001…`.
- **Timestamps:** ISO-8601 strings with `+05:30`. (Workbook decision timestamps are passed through as-is: `"2026-09-22 11:00:00"`.)
- **Idempotency:** approving/processing an already-processed decision returns the current `DecisionDetail`; it never creates duplicate notifications.
- **Enums:** see `schemas.py`. `ActionStatus` = Pending, Acknowledged, InProgress, Completed, Blocked, Withdrawn, ReviewRequired. `DecisionStatus` = Draft, Approved, Revised, Reversed.

## 2. Confidentiality: the *restricted view* rule (R4) — applies to every endpoint

Let `can_view = rank(viewer.clearance) >= rank(decision.visibility)` (Internal=0 < Confidential=1).

If the viewer **cannot** view a decision, the server must never send: the decision text, decider, root work item, decision type, other people's items/owners, other notifications, or audit detail. Concretely:

| Endpoint | Restricted view returns |
|---|---|
| `GET /api/decisions` | `text:"Confidential decision"`, `decision_type:"Other"`, `decider_id:"REDACTED"`, `root_work_id:"REDACTED"` |
| `GET /api/decisions/{id}` | `decision.decision_text:"Confidential decision"`, `decision_type:"Other"`, `decider_id/root_work_id:"REDACTED"`, `impact` = only items the viewer owns (reason `"Affected by a confidential decision"`), `excluded:[]`, `recipients:[viewer]`, `notifications` = only viewer's own, `note:"Restricted view: …"` — **see `decision_detail_B008_internal_viewer_E012.json`** |
| `GET /api/audit` | event `detail:{"redacted":true}` for events of that decision |
| `GET /api/programs/{p}/graph` | nodes with `visibility:"Confidential"` above clearance → `restricted:true`, `deliverable/owner_id/team/due_date: null` (edges kept; shape only) |
| notifications | `content.redacted:true`, `decision_text/decision_type/decider_id: null`, `message` contains only own items + `safe_context` |

Redaction is **always done on the server**. The frontend renders what it gets, never "hides" fields client-side as a security measure.

Visible notifications: a recipient sees their own. The decider and the decider's manager (if they have clearance for the decision) also see all notifications of that decision.

## 3. Endpoints

Legend: **P0** must-have for demo · **P1** should-have · **P2** stretch. "Owner" = who implements the server side.

### Org & admin (owner B2)
| P | Method & path | Request → Response | Fixture |
|---|---|---|---|
| P0 | `GET /api/health` | → `{"ok":true}` | |
| P0 | `GET /api/employees` | → `Employee[]` (no auth; feeds the "view as" switcher) | `employees.json` |
| P0 | `POST /api/import` | optional multipart `file` (default: bundled workbook) → `{ok, counts, issues: Issue[]}`; blocking issues ⇒ `422 import_blocked`. Wipes derived state (impacts, notifications, audit), loads org + the 60 workbook decisions with their given status, `processed=false`. | `import_report.json` |
| P0 | `POST /api/replay` | `ReplayRequest{split}` → `{processed:int, held_drafts:int}`. Processes workbook decisions of the split **in timestamp order** as actor `system` (Approved → impact + notifications / reversal; Draft → held, audit only). Idempotent. | |
| P0 | `POST /api/reset` | → `{ok:true}` clears derived state and UI-created decisions; keeps imported org. | |
| P0 | `GET /api/org/summary` | → `OrgSummary` | `org_summary.json` |
| P0 | `GET /api/dashboard` | → `DashboardCounts` | `dashboard.json` |
| P1 | `GET /api/programs/{program_id}/graph` | → `ProgramGraph` (restricted nodes per §2). Edge `source`=prerequisite → `target`=dependent. | `graph_P008_as_E012.json` |

### Decisions
| P | Owner | Method & path | Request → Response | Fixture |
|---|---|---|---|---|
| P0 | B3 | `POST /api/decisions/interpret` | `InterpretRequest` → `InterpretResult`. **No persistence.** `status:"needs_clarification"` carries `questions[]`. | `interpret_ok.json`, `interpret_needs_clarification.json` |
| P0 | B2 | `POST /api/decisions` | `CreateDecisionRequest` → `DecisionDetail` (201). Always stored as **Draft**, `decider_id = X-User`. Calls B3's `interpret_text`; if unresolved and no structured override ⇒ `422 needs_clarification`. **Creates no impact, no notifications** (note: "Draft: no impact analysis or notifications were created."). A `Reverse` text with `reverses_id` is allowed (becomes a Draft reversal). | `decision_detail_draft_created.json` |
| P0 | B2 | `GET /api/decisions?status=&program_id=` | → `DecisionSummary[]` (restricted per §2), ordered by timestamp | `decisions_list_as_E012.json` |
| P0 | B2 | `GET /api/decisions/{id}` | → `DecisionDetail` (restricted per §2) | `decision_detail_B008_*.json`, `decision_detail_B010_reversal_E030.json` |
| P1 | B2 | `GET /api/decisions/{id}/preview` | → `DecisionDetail` computed read-only (what-if: impact + recipients, `notifications:[]`, note "Preview only: nothing was sent."). Never writes notifications; allowed for Drafts. | `decision_preview_draft.json` |
| P0 | B2 | `POST /api/decisions/{id}/approve` | no body → `DecisionDetail`. Only the decider or the decider's manager (`403 forbidden` otherwise); only Draft (`409 conflict` if not). Sets Approved, runs impact → recipients → redaction → notifications. If it is a reversal decision, reconciles the target (R5). Idempotent. | `decision_detail_B008_decider_E030_after_reversal.json` |
| P0 | B2 | `POST /api/decisions/{id}/process` | no body → `DecisionDetail`. For an already-**Approved** workbook decision that is not processed yet (same pipeline as approve; actor = X-User). | |
| P0 | B2 | `POST /api/decisions/{id}/reverse` | `{text?: string}` → `DecisionDetail` of the **new reversal decision** (Approved, `reverses_id={id}`, same visibility). Only decider/manager of the target; target must be Approved & processed. Reconciles target actions (R5): Pending→Withdrawn; Acknowledged/InProgress/Completed/Blocked→ReviewRequired; correction notifications to the same recipients. Target becomes `Reversed`. | `decision_detail_B010_reversal_E030.json` |
| P2 | B2 | `POST /api/decisions/{id}/revise` | `CreateDecisionRequest` → `DecisionDetail` (revision). Recompute scope, diff old/new, keep/update/withdraw/add, corrections only to changed recipients. Stretch. | |
| P1 | B3 | `POST /api/decisions/{id}/explain` | → `ExplainResponse` (plain language, built only from the viewer-permitted detail; template fallback, `source` says which) | `explain_response.json` |

### Notifications / actions (owner B2)
| P | Method & path | Request → Response | Fixture |
|---|---|---|---|
| P0 | `GET /api/notifications?mine=true&decision_id=&status=` | → `Notification[]`. `mine=true` (default) = recipient is X-User. Content already redacted. | `notifications_mine_E012.json`, `notifications_B008_before_reversal.json` |
| P0 | `POST /api/notifications/{id}/transition` | `TransitionRequest{to,note}` → `Notification`. Only the recipient (`403 forbidden`). Allowed: Pending→Acknowledged\|Blocked; Acknowledged→InProgress\|Blocked; InProgress→Completed\|Blocked; Blocked→InProgress. Else `409 invalid_transition` with `details.allowed`. Writes an action log + audit event. | `notification_transition_response.json`, `error_invalid_transition.json`, `error_forbidden.json` |
| P1 | `POST /api/notifications/{id}/resolve` | `ResolveRequest{resolution:"withdraw"\|"compensated"}` → `Notification`. Decider/manager only; only from `ReviewRequired` (→`Withdrawn` or →`Completed`). | |

### Audit (owner B2)
| P | Method & path | Response | Fixture |
|---|---|---|---|
| P0 | `GET /api/audit?decision_id=&limit=200` | `AuditEvent[]` ascending by `seq` (restricted per §2). Events: `decision_received`, `interpretation_validated`, `held_no_action`, `approved`, `impact_computed`, `notification_created`, `acknowledged`, `status_changed`, `action_reconciled`, `reversal_needs_review`, `resolved`. | `audit_B008_B010_as_decider.json`, `audit_B008_B010_as_E012.json` |

### Benchmark (owner B2 route, B3 logic)
| P | Method & path | Request → Response | Fixture |
|---|---|---|---|
| P1 | `POST /api/benchmark/run` | `{split:"dev"|"holdout"|"all"}` → `BenchmarkResult` | `benchmark_holdout_example.json` |

## 4. Core business semantics every implementer must honour

1. **R1** Only `Approved` triggers impact/notifications. Draft ⇒ stored + audited `held_no_action`, zero notifications.
2. **R2** Impact = root + everything reachable `prerequisite → dependent` (the workbook row `dependent_work_id requires prerequisite_work_id`). Never reverse the direction; never bidirectional.
3. **R3** Recipients = distinct owners of **Open** affected items; Closed items are traversed but their owner is not notified for that item. One notification per recipient per decision, listing that recipient's items.
4. **R4** Recipient clearance < decision visibility ⇒ redacted notification. Server-side only.
5. **R5** A reversal reuses the **stored scope** of the decision it reverses; Pending→Withdrawn, acted-on→ReviewRequired; correction notifications to the same recipients; history preserved (never delete).
6. Reprocessing never duplicates (idempotency key = sha256(decision_id | recipient | kind)).
7. The LLM never decides anything above. It interprets text (B3) and may reword already-redacted messages.

## 5. Frontend client function names (F1 implements in `frontend/src/api/client.ts`; F2 consumes)

```ts
api.getEmployees(): Promise<Employee[]>
api.getOrgSummary(): Promise<OrgSummary>
api.getDashboard(): Promise<DashboardCounts>
api.importWorkbook(): Promise<{ok:boolean; counts:Record<string,number>; issues:Issue[]}>
api.replay(split): Promise<{processed:number; held_drafts:number}>
api.reset(): Promise<{ok:boolean}>
api.interpret(req: InterpretRequest): Promise<InterpretResult>
api.createDecision(req: CreateDecisionRequest): Promise<DecisionDetail>
api.listDecisions(q?: {status?:string; program_id?:string}): Promise<DecisionSummary[]>
api.getDecision(id): Promise<DecisionDetail>
api.previewDecision(id): Promise<DecisionDetail>
api.approveDecision(id): Promise<DecisionDetail>
api.processDecision(id): Promise<DecisionDetail>
api.reverseDecision(id, text?): Promise<DecisionDetail>
api.explainDecision(id): Promise<ExplainResponse>
api.getProgramGraph(programId): Promise<ProgramGraph>
api.listNotifications(q?: {mine?:boolean; decision_id?:string; status?:string}): Promise<Notification[]>
api.transition(id, req: TransitionRequest): Promise<Notification>
api.resolveReview(id, req: ResolveRequest): Promise<Notification>
api.getAudit(q?: {decision_id?:string; limit?:number}): Promise<AuditEvent[]>
api.runBenchmark(split): Promise<BenchmarkResult>
```
Errors throw `ApiError{status, code, message, details}`. Mock mode: `VITE_USE_MOCKS=1` makes the client return the fixtures above (so the UI runs with no backend).

Shared React state (F1 provides in hour 1; F2 consumes): `useCurrentUser(): {user: Employee|null; setUserId(id): void}` — the "view as" employee; the client automatically sends `X-User`.


---

# YOUR ROLE BRIEF

# ROLE B2 — Persistence, API, Lifecycle & Integration (Backend 2, integrator)

## Mission
You turn the pure core into a running system: SQLite persistence, FastAPI endpoints, decision lifecycle, action tracking, the **restricted-view (confidentiality) layer**, audit — and you are the **integrator** who owns the contract and merges. Your first deliverable within an hour unblocks both frontend engineers.

## You OWN
`backend/app/schemas.py` · `db.py` · `repo.py` · `services/**` · `main.py` · `api/{org,decisions,notifications,audit,admin}.py` · `contracts/**` · `tools/make_fixtures.py` · `backend/tests/test_api_*.py` · `docs/` · repo setup (`requirements.txt`, `Makefile`/scripts, root README run instructions, CORS, `.gitignore`)

## You must NOT touch
`core/**` (B1), `interpret/**`, `llm/**`, `benchmark/**`, `split.py`, `api/ai.py` (B3), `frontend/**`.

## Depends on (all exist as working code/stubs)
- B1 core: `Org.load, validate_org, discover_impact, excluded_items, select_recipients, build_content, plan_reversal, can_transition, can_view`.
- B3 (stubs exist, signatures frozen): `interpret.service.interpret_text(text, org, visibility=None) -> InterpretResult`; `llm.polish.polish_message(content) -> str`; `llm.explain.explain_impact(detail) -> str`; `benchmark.run.run_benchmark(split, org) -> BenchmarkResult`.

## Interfaces you provide to others
- **HTTP API exactly as `contracts/API_CONTRACT.md`** (frontend).
- To B3: `services/decisions.py: get_decision_detail(decision_id: str, viewer_id: str) -> DecisionDetail` (viewer-filtered; B3's explain endpoint calls it). Create the signature in hour 1.
- Router auto-discovery in `main.py`: include every `app/api/*.py` module that exposes `router` (so B3's `api/ai.py` plugs in without editing your file).

## Deliverables (in order)
**H0–1 (P0) UNBLOCK THE FRONTEND — do this first**
1. FastAPI app + `GET /api/health`, CORS for `http://localhost:5173`, `X-User` dependency (401 if missing/unknown), error handlers producing `ErrorResponse`, router auto-discovery.
2. **Mock mode** `MOCK_API=1`: every endpoint in the contract returns the matching fixture from `contracts/fixtures/` (by static mapping). Frontend integrates against real HTTP from hour 1. Push to `main` and announce.
3. Create `services/decisions.py` with the `get_decision_detail` signature (can raise NotImplementedError) so B3 can import.

**H1–6 (P0) Persistence & lifecycle**
4. `db.py`: schema from README §5 (tables: employees, work_items, dependencies, decisions, decision_impacts, notifications, action_logs, audit_logs, review_queue) with `tenant_id='default'` columns; `audit_logs` append-only via triggers (`RAISE(ABORT)` on UPDATE/DELETE); `notifications.idempotency_key UNIQUE`.
5. `POST /api/import` (default bundled workbook or uploaded file) → `Org.load` + `validate_org`; blocking issues ⇒ 422; loads 60 workbook decisions with given status, `processed=false`.
6. `POST /api/decisions` (calls B3 interpret; stores **Draft**, decider = X-User, no impact/no notifications, audit `decision_received`+`interpretation_validated`), `GET /api/decisions`, `GET /api/decisions/{id}`.
7. `approve` / `process` / `reverse` services: R1 gate → `discover_impact` → persist `decision_impacts` → `select_recipients` → `build_content` → `polish_message` (only if `LLM_ENABLED=1`, never on redacted facts change) → notifications with idempotency key → audit events. Reverse: load stored scope + notifications → `plan_reversal` → apply updates → create corrections → mark target `Reversed` → audit. **All in one DB transaction.**
8. `POST /api/notifications/{id}/transition` with `can_transition`, recipient-only, action log + audit; `GET /api/notifications`.

**H6–12 (P0/P1)**
9. **`services/visibility.py` — the restricted-view layer** implementing contract §2 for decisions, detail, audit, graph, notifications. One module, used by all routers; nothing else decides redaction.
10. `replay` (workbook decisions in timestamp order, split-aware using `data/split.json`), `reset`, `dashboard`, `org/summary`, `programs/{p}/graph`, `preview`, audit endpoint, `resolve`, benchmark route (calls B3).
11. **Golden tests** `tests/test_api_golden.py`: after `import` + `replay(all)` the DB must reproduce B1's reference numbers (54 approved processed, 6 held, 202 actions, 28 redacted, 19 withdrawn, 19 corrections, 335 audit events), and the P008 story must structurally match the fixtures (`decision_detail_B008_*`, `…B010…`, audit files). Also: draft creates zero notifications; restricted view leaks nothing (grep response JSON for the decision text, root id, decider id); forbidden/transition errors; idempotent approve; concurrent double-approve.

**H12–20 (P1/P2)**
12. Revision endpoint (uses B1 `plan_revision`) — stretch. Review queue for `reversal_needs_review`/blockers/clarification requests surfaced in `DecisionDetail.review_items`.
13. Run commands & docs: `make dev` (uvicorn + vite), `.env.example` (`MOCK_API`, `LLM_ENABLED`, `LLM_PROVIDER`, `LLM_API_KEY`, `DB_PATH`), one-page run guide in root README.

## Integrator duties (continuous)
- You approve contract changes together with F1; update schemas.py, types.ts (F1 edits it — you just review), API_CONTRACT.md, fixtures in the same PR; run `python tools/make_fixtures.py`.
- Merge order: B1 → B2 → B3 → F1 → F2 (core, then API, then plugins, then UI); keep `main` runnable.
- Checkpoints: **H8** first end-to-end (FE → real API: draft → approve → notifications); **H16** full demo flow + dev benchmark; **H20** freeze + holdout run (B3).

## Acceptance
`pytest` green; mock mode and real mode return shape-identical payloads (test by validating real responses with `schemas.py` models); `grep` of restricted-view JSON finds no confidential strings; every state change has an audit row.

## Pitfalls
Never recompute scope on reversal — load stored `decision_impacts`; never delete rows; redaction only in `visibility.py`; the decider and their manager see all notifications of the decision only if they pass `can_view`; return `DecisionDetail` from every decision mutation; NaN/None handling for `reverses_id`.


---

# CODE CONTRACT — backend/app/schemas.py (Pydantic, frozen)
```python
"""API + domain contract (single source of truth). FROZEN after the hour-1 contract freeze.
Changes need a PR approved by B2 (owner) and a heads-up to F1. Frontend types mirror this file
(frontend/src/types.ts). Fixtures in contracts/fixtures/ are validated against these models."""
from __future__ import annotations
from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict

Clearance = Literal["Internal", "Confidential"]
Visibility = Literal["Internal", "Confidential"]
DecisionStatus = Literal["Draft", "Approved", "Revised", "Reversed"]
ItemStatus = Literal["Open", "Closed"]
ImpactKind = Literal["root", "direct", "indirect"]
ActionStatus = Literal["Pending", "Acknowledged", "InProgress", "Completed", "Blocked", "Withdrawn", "ReviewRequired"]
NotificationKind = Literal["action", "correction"]
DecisionType = Literal["Budget revision", "Reschedule", "Cancel", "Suspend", "Scope change", "Reverse", "Other"]


class Base(BaseModel):
    model_config = ConfigDict(extra="forbid")


# ---- organisation (imported) ------------------------------------------------------------
class Employee(Base):
    employee_id: str
    team: str
    role: str
    manager_id: Optional[str] = None
    clearance: Clearance


class WorkItem(Base):
    work_id: str
    program_id: str
    deliverable: str
    owner_id: str
    team: str
    status: ItemStatus
    due_date: str
    visibility: Visibility


class Issue(Base):                     # ingest validation result
    severity: Literal["blocking", "warning"]
    code: str
    message: str
    ref: Optional[str] = None


# ---- decisions ---------------------------------------------------------------------------
class Decision(Base):
    decision_id: str
    timestamp: str
    program_id: str
    root_work_id: str
    decider_id: str
    decision_type: DecisionType
    status: DecisionStatus
    visibility: Visibility
    reverses_id: Optional[str] = None
    decision_text: str
    processed: bool = False            # True once impact+notifications were generated (Approved only)


class ItemRef(Base):
    work_id: str
    deliverable: str
    program_id: str
    due_date: str


class ImpactItem(Base):
    work_id: str
    depth: int
    kind: ImpactKind
    via_work_id: Optional[str] = None
    path: list[str]
    owner_id: str
    work_status: ItemStatus
    notify_owner: bool                 # R3: False for Closed items
    reason: str


class ExcludedItem(Base):
    work_id: str
    reason: str                        # e.g. "no dependency path from root (R2)"


class NotificationContent(Base):
    redacted: bool
    your_items: list[ItemRef]
    decision_type: Optional[str] = None   # None when redacted
    decision_text: Optional[str] = None   # None when redacted
    decider_id: Optional[str] = None      # None when redacted
    safe_context: Optional[str] = None    # only when redacted
    message: str                          # human-readable text actually shown to the recipient


class Notification(Base):
    notification_id: str
    decision_id: str
    recipient_id: str
    kind: NotificationKind
    work_ids: list[str]
    status: ActionStatus
    supersedes_id: Optional[str] = None   # correction -> the action it corrects
    content: NotificationContent
    history: list[str]
    created_at: str
    updated_at: str


class ReviewItem(Base):
    review_id: str
    decision_id: str
    reason: str
    state: Literal["Open", "Resolved"]


class DecisionDetail(Base):
    decision: Decision
    impact: list[ImpactItem]
    excluded: list[ExcludedItem]
    recipients: list[str]                 # distinct recipient employee_ids
    notifications: list[Notification]     # already filtered/redacted for the viewer (X-User)
    reverses: Optional[str] = None
    reversed_by: Optional[str] = None
    review_items: list[ReviewItem] = []
    note: Optional[str] = None            # e.g. "Draft: no impact analysis or notifications were created"


class DecisionSummary(Base):
    decision_id: str
    timestamp: str
    program_id: str
    decision_type: str
    status: DecisionStatus
    visibility: Visibility
    root_work_id: str
    decider_id: str
    reverses_id: Optional[str] = None
    processed: bool
    text: str                              # redacted to "Confidential decision" for Internal viewers


# ---- interpretation ---------------------------------------------------------------------
class Interpretation(Base):
    decision_type: DecisionType
    program_id: Optional[str] = None
    root_work_id: Optional[str] = None
    deliverable: Optional[str] = None
    reverses_id: Optional[str] = None
    instruction: Optional[str] = None
    visibility: Optional[Visibility] = None
    missing: list[str] = []
    confidence: float = 1.0
    source: Literal["structured", "template", "llm"] = "template"


class InterpretRequest(Base):
    text: str
    visibility: Optional[Visibility] = None


class InterpretResult(Base):
    status: Literal["ok", "needs_clarification"]
    interpretation: Interpretation
    questions: list[str] = []


class CreateDecisionRequest(Base):
    text: str
    visibility: Visibility = "Internal"
    # optional structured override (used when interpretation asked for clarification)
    program_id: Optional[str] = None
    root_work_id: Optional[str] = None
    decision_type: Optional[DecisionType] = None
    reverses_id: Optional[str] = None


class TransitionRequest(Base):
    to: Literal["Acknowledged", "InProgress", "Completed", "Blocked"]
    note: Optional[str] = None


# ---- audit / dashboard / benchmark ------------------------------------------------------
class AuditEvent(Base):
    seq: int
    ts: str
    decision_id: Optional[str] = None
    event: str
    actor: Optional[str] = None
    detail: dict = {}                      # redacted server-side for under-cleared viewers


class DashboardCounts(Base):
    decisions_by_status: dict[str, int]
    actions_by_status: dict[str, int]
    review_open: int
    redacted_notifications: int
    drafts_held: int


class SetScore(Base):
    precision: float
    recall: float
    f1: float


class BenchmarkResult(Base):
    split: Literal["dev", "holdout", "all"]
    decisions: int
    affected_work: SetScore
    recipients: SetScore
    redaction_correct: float               # fraction of notifications whose redaction flag matches oracle
    action_status_correct: float
    failures: list[str] = []


class ErrorDetail(Base):
    code: str                              # e.g. "forbidden", "invalid_transition", "not_found", "needs_clarification"
    message: str
    details: dict = {}


class ErrorResponse(Base):
    error: ErrorDetail


# ---- graph ------------------------------------------------------------------------------
class GraphNode(Base):
    work_id: str
    deliverable: Optional[str]            # None when restricted for the viewer
    owner_id: Optional[str]
    team: Optional[str]
    status: ItemStatus
    due_date: Optional[str]
    visibility: Visibility
    restricted: bool = False


class GraphEdge(Base):
    source: str                           # prerequisite
    target: str                           # dependent (impact flows source -> target)


class ProgramGraph(Base):
    program_id: str
    nodes: list[GraphNode]
    edges: list[GraphEdge]


# ---- misc endpoints ---------------------------------------------------------------------
class ProgramInfo(Base):
    program_id: str
    work_items: int


class OrgSummary(Base):
    employees: int
    work_items: int
    dependencies: int
    decisions: int
    teams: list[str]
    programs: list[ProgramInfo]


class ExplainResponse(Base):
    text: str
    source: Literal["llm", "template"]


class ResolveRequest(Base):            # decider/manager resolves a ReviewRequired notification
    resolution: Literal["withdraw", "compensated"]
    note: Optional[str] = None


class ReplayRequest(Base):
    split: Literal["dev", "holdout", "all"] = "all"

```
