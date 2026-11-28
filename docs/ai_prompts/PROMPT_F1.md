# INSTRUCTIONS TO THE AI ASSISTANT

You are the AI pair-programmer for **Frontend 1 — App Shell, API Client, Decision Flow, Dashboard, Audit** on a 5-person hackathon team building *Ripple Intelligence* (INNOVEDAM 2026, PS-02). Everything you need is in this document: the challenge, the verified dataset facts and business rules, the architecture, the frozen API contract, the file-ownership map and your role brief.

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

# ROLE F1 — Frontend Lead: App Shell, API Client, Decision Flow, Dashboard, Audit (Frontend 1)

## Mission
You build the frontend foundation and the **decision lifecycle UI**: submit → interpret → draft → approve → reverse; plus the dashboard, audit history and admin/benchmark panel. Your foundation (client, mock mode, current-user state, shared components) is what F2 builds on, so ship it in the first 2 hours.

## You OWN
`frontend/` scaffold & config (`package.json`, `vite.config.ts`, `tsconfig`, `index.html`) · `src/{main.tsx,App.tsx,router.tsx,theme.css,types.ts}` · `src/api/**` · `src/state/**` · `src/components/common/**` · `src/pages/{Dashboard,Decision,Audit,Admin}/**`

## You must NOT touch
`src/pages/{Impact,Actions}/**`, `src/components/{graph,actions}/**` (F2), anything in `backend/`, `contracts/` (propose changes to B2; you co-approve contract PRs).

## Depends on
`contracts/API_CONTRACT.md`, `frontend/src/types.ts` (exists, mirrors `schemas.py`), `contracts/fixtures/*.json` (23 real example payloads). B2 serves the fixtures over real HTTP within hour 1 (`MOCK_API=1`); until then use `VITE_USE_MOCKS=1`.

## Interfaces you provide to F2 (publish in the first 2 hours, then keep stable)
```ts
// src/api/client.ts — all functions listed in API_CONTRACT §5; sends X-User automatically; throws ApiError
// src/state/user.ts
useCurrentUser(): { user: Employee | null; setUserId(id: string): void }   // "view as"
// src/components/common/: Layout (nav with the 5 screens + view-as switcher), StatusBadge(status), RedactedBadge,
//   ClearanceBadge, Loading, EmptyState, ErrorBanner, Timestamp, Page(title, actions)
// routes: /  /decisions  /decisions/:id  /impact/:decisionId  /actions  /audit  /admin
```
F2 owns the pages at `/impact/:decisionId` and `/actions`; you only link to them (`<Link to={`/impact/${id}`}>`).

## Deliverables (in order)
**H0–2 (P0) Foundation**
1. `npm create vite` React+TS; routing; one styling approach (pick once: CSS variables or Tailwind). Copy `types.ts` as-is (already in repo).
2. `src/api/client.ts` with every function in contract §5 + `ApiError`; `VITE_USE_MOCKS=1` imports `contracts/fixtures/*.json` and returns them (map each function to its fixture). `VITE_API_URL` default `http://localhost:8000`.
3. `useCurrentUser` + Layout with the **view-as employee switcher** (loads `GET /api/employees`, persisted in `sessionStorage` with try/catch). Common components above. Push; tell F2.

**H2–8 (P0) Decision Analysis screen** (`/decisions`, `/decisions/:id`)
4. Left: decisions list (`listDecisions`) with status chips (Draft/Approved/Reversed), visibility lock icon, program filter. Restricted rows arrive already masked — render as-is.
5. New-decision panel: textarea (+ Internal/Confidential selector) → `interpret` → show the **structured interpretation** (type, program, root work item, instruction, source: template/llm, confidence). If `needs_clarification`: show `questions[]` and inputs for the missing fields (program, deliverable/root, reverses_id) → `createDecision` with the structured override. Save as Draft.
6. Decision detail: status timeline (Draft → Approved → Reversed), banner when Draft: *"Draft — no impact analysis or notifications were created"* (use `DecisionDetail.note`). **Preview impact** button (`previewDecision`) clearly labelled "what-if, nothing sent". **Approve** button (only enabled for the decider/their manager and Drafts) → `approveDecision`. **Reverse** button (confirm dialog) → `reverseDecision`. After each action show the returned `DecisionDetail`: impact summary (counts: direct/indirect/closed), recipients list, link to `/impact/:id` and `/actions`. "Explain" button → `explainDecision`.
7. Handle every error code (`forbidden`, `conflict`, `invalid_transition`, `needs_clarification`) with a readable message; loading/empty/error states everywhere.

**H8–14 (P0/P1) Dashboard, Audit, Admin**
8. Dashboard (`/`): cards from `getDashboard` (decisions by status, actions by status, drafts held, review-open, redacted count) + recent decisions; small chart (simple SVG/CSS bars — no heavy library).
9. Audit History (`/audit`): chronological timeline (`getAudit`, optional `decision_id` filter), event icons, actor, timestamp; reversal links (B010 ⟶ B008) clickable; redacted events show a "Details hidden (confidential)" row.
10. Admin (`/admin`) for demo ops: Import workbook, Replay (dev/holdout/all), Reset, Run benchmark (shows `BenchmarkResult` P/R/F1 table + failures). Guard with a confirm.

**H14–20 (P1/P2) Polish**
11. Review queue badge when `review_items` open; keyboard/focus accessibility; responsive down to 1024px; empty-state copy; demo path rehearsal; fix integration bugs with B2 (checkpoints H8, H16).

## Acceptance
`npm run build` passes with no TS errors; whole app works in mock mode; with the real API the P008 demo (below) runs without console errors; no field is hidden "client-side for security" — the server already redacted; the UI never shows `decision_text` when `content.redacted` is true.

## Demo path you must keep working (P008, Confidential)
1. As **E030** enter "Suspend: Security review for program 08; move milestone by 5 working days." (Confidential) → interpretation shown → saved as Draft ("0 actions"). 2. Preview. 3. Approve. 4. (F2) Impact Explorer shows W080 → W074 → W075/W076(closed). 5. (F2) As E012 acknowledge; as E030 start. 6. Reverse (B010-style). 7. Audit shows chain, history preserved.

## Pitfalls
`X-User` must be sent on every call; never cache one user's data for another (clear queries on user switch); don't parse dates with `new Date()` assumptions for workbook timestamps (`"2026-09-22 11:00:00"` has a space); the "Approve" gate is enforced by the server — the button state is just UX.


---

# CODE CONTRACT — frontend/src/types.ts (frozen)
```ts
// Mirrors backend/app/schemas.py (source of truth). OWNER: F1. Keep in sync when schemas change (see contracts/schemas.json).
export type Clearance = "Internal" | "Confidential";
export type Visibility = Clearance;
export type DecisionStatus = "Draft" | "Approved" | "Revised" | "Reversed";
export type ItemStatus = "Open" | "Closed";
export type ImpactKind = "root" | "direct" | "indirect";
export type ActionStatus = "Pending" | "Acknowledged" | "InProgress" | "Completed" | "Blocked" | "Withdrawn" | "ReviewRequired";
export type NotificationKind = "action" | "correction";
export type DecisionType = "Budget revision" | "Reschedule" | "Cancel" | "Suspend" | "Scope change" | "Reverse" | "Other";

export interface Employee { employee_id: string; team: string; role: string; manager_id: string | null; clearance: Clearance }
export interface Issue { severity: "blocking" | "warning"; code: string; message: string; ref: string | null }
export interface Decision { decision_id: string; timestamp: string; program_id: string; root_work_id: string; decider_id: string; decision_type: DecisionType; status: DecisionStatus; visibility: Visibility; reverses_id: string | null; decision_text: string; processed: boolean }
export interface DecisionSummary { decision_id: string; timestamp: string; program_id: string; decision_type: string; status: DecisionStatus; visibility: Visibility; root_work_id: string; decider_id: string; reverses_id: string | null; processed: boolean; text: string }
export interface ItemRef { work_id: string; deliverable: string; program_id: string; due_date: string }
export interface ImpactItem { work_id: string; depth: number; kind: ImpactKind; via_work_id: string | null; path: string[]; owner_id: string; work_status: ItemStatus; notify_owner: boolean; reason: string }
export interface ExcludedItem { work_id: string; reason: string }
export interface NotificationContent { redacted: boolean; your_items: ItemRef[]; decision_type: string | null; decision_text: string | null; decider_id: string | null; safe_context: string | null; message: string }
export interface Notification { notification_id: string; decision_id: string; recipient_id: string; kind: NotificationKind; work_ids: string[]; status: ActionStatus; supersedes_id: string | null; content: NotificationContent; history: string[]; created_at: string; updated_at: string }
export interface ReviewItem { review_id: string; decision_id: string; reason: string; state: "Open" | "Resolved" }
export interface DecisionDetail { decision: Decision; impact: ImpactItem[]; excluded: ExcludedItem[]; recipients: string[]; notifications: Notification[]; reverses: string | null; reversed_by: string | null; review_items: ReviewItem[]; note: string | null }
export interface Interpretation { decision_type: DecisionType; program_id: string | null; root_work_id: string | null; deliverable: string | null; reverses_id: string | null; instruction: string | null; visibility: Visibility | null; missing: string[]; confidence: number; source: "structured" | "template" | "llm" }
export interface InterpretRequest { text: string; visibility?: Visibility | null }
export interface InterpretResult { status: "ok" | "needs_clarification"; interpretation: Interpretation; questions: string[] }
export interface CreateDecisionRequest { text: string; visibility?: Visibility; program_id?: string | null; root_work_id?: string | null; decision_type?: DecisionType | null; reverses_id?: string | null }
export interface TransitionRequest { to: "Acknowledged" | "InProgress" | "Completed" | "Blocked"; note?: string | null }
export interface AuditEvent { seq: number; ts: string; decision_id: string | null; event: string; actor: string | null; detail: Record<string, unknown> }
export interface DashboardCounts { decisions_by_status: Record<string, number>; actions_by_status: Record<string, number>; review_open: number; redacted_notifications: number; drafts_held: number }
export interface SetScore { precision: number; recall: number; f1: number }
export interface BenchmarkResult { split: "dev" | "holdout" | "all"; decisions: number; affected_work: SetScore; recipients: SetScore; redaction_correct: number; action_status_correct: number; failures: string[] }
export interface ErrorResponse { error: { code: string; message: string; details: Record<string, unknown> } }
export interface GraphNode { work_id: string; deliverable: string | null; owner_id: string | null; team: string | null; status: ItemStatus; due_date: string | null; visibility: Visibility; restricted: boolean }
export interface GraphEdge { source: string; target: string }   // source = prerequisite, target = dependent; impact flows source -> target
export interface ProgramGraph { program_id: string; nodes: GraphNode[]; edges: GraphEdge[] }
export interface ProgramInfo { program_id: string; work_items: number }
export interface OrgSummary { employees: number; work_items: number; dependencies: number; decisions: number; teams: string[]; programs: ProgramInfo[] }
export interface ExplainResponse { text: string; source: "llm" | "template" }
export interface ResolveRequest { resolution: "withdraw" | "compensated"; note?: string | null }
export interface ReplayRequest { split?: "dev" | "holdout" | "all" }

```

# SAMPLE PAYLOADS (real engine output; more in contracts/fixtures/)
### contracts/fixtures/decision_detail_B008_internal_viewer_E012.json
```json
{
  "decision": {
    "decision_id": "B008",
    "timestamp": "2026-09-22 11:00:00",
    "program_id": "P008",
    "root_work_id": "REDACTED",
    "decider_id": "REDACTED",
    "decision_type": "Other",
    "status": "Reversed",
    "visibility": "Confidential",
    "reverses_id": null,
    "decision_text": "Confidential decision",
    "processed": true
  },
  "impact": [
    {
      "work_id": "W074",
      "depth": 1,
      "kind": "direct",
      "via_work_id": null,
      "path": [
        "W074"
      ],
      "owner_id": "E012",
      "work_status": "Open",
      "notify_owner": true,
      "reason": "Affected by a confidential decision"
    }
  ],
  "excluded": [],
  "recipients": [
    "E012"
  ],
  "notifications": [
    {
      "notification_id": "N0001",
      "decision_id": "B008",
      "recipient_id": "E012",
      "kind": "action",
      "work_ids": [
        "W074"
      ],
      "status": "ReviewRequired",
      "supersedes_id": null,
      "content": {
        "redacted": true,
        "your_items": [
          {
            "work_id": "W074",
            "deliverable": "Launch assets",
            "program_id": "P008",
            "due_date": "2026-10-02"
          }
        ],
        "decision_type": null,
        "decision_text": null,
        "decider_id": null,
        "safe_context": "A confidential decision affects the work items listed. Review them with your manager.",
        "message": "A decision affects your work. Please review and act. Items: W074 Launch assets (due 2026-10-02). A confidential decision affects the work items listed. Review them with your manager."
      },
      "history": [
        "Pending",
        "Acknowledged",
        "ReviewRequired"
      ],
      "created_at": "2026-09-22T11:05:00+05:30",
      "updated_at": "2026-09-22T11:40:00+05:30"
    }
  ],
  "reverses": null,
  "reversed_by": "REDACTED",
  "review_items": [],
  "note": "Restricted view: details of this confidential decision are hidden."
}
```

### contracts/fixtures/notifications_mine_E012.json
```json
[
  {
    "notification_id": "N0001",
    "decision_id": "B008",
    "recipient_id": "E012",
    "kind": "action",
    "work_ids": [
      "W074"
    ],
    "status": "ReviewRequired",
    "supersedes_id": null,
    "content": {
      "redacted": true,
      "your_items": [
        {
          "work_id": "W074",
          "deliverable": "Launch assets",
          "program_id": "P008",
          "due_date": "2026-10-02"
        }
      ],
      "decision_type": null,
      "decision_text": null,
      "decider_id": null,
      "safe_context": "A confidential decision affects the work items listed. Review them with your manager.",
      "message": "A decision affects your work. Please review and act. Items: W074 Launch assets (due 2026-10-02). A confidential decision affects the work items listed. Review them with your manager."
    },
    "history": [
      "Pending",
      "Acknowledged",
      "ReviewRequired"
    ],
    "created_at": "2026-09-22T11:05:00+05:30",
    "updated_at": "2026-09-22T11:40:00+05:30"
  },
  {
    "notification_id": "N0004",
    "decision_id": "B010",
    "recipient_id": "E012",
    "kind": "correction",
    "work_ids": [
      "W074"
    ],
    "status": "Pending",
    "supersedes_id": "N0001",
    "content": {
      "redacted": true,
      "your_items": [
        {
          "work_id": "W074",
          "deliverable": "Launch assets",
          "program_id": "P008",
          "due_date": "2026-10-02"
        }
      ],
      "decision_type": null,
      "decision_text": null,
      "decider_id": null,
      "safe_context": "A confidential decision affects the work items listed. Review them with your manager.",
      "message": "A previous decision affecting your work was reversed. Please withdraw or review the earlier instruction. Items: W074 Launch assets (due 2026-10-02). A confidential decision affects the work items listed. Review them with your manager."
    },
    "history": [
      "Pending"
    ],
    "created_at": "2026-09-22T11:05:00+05:30",
    "updated_at": "2026-09-22T11:41:00+05:30"
  }
]
```

### contracts/fixtures/interpret_needs_clarification.json
```json
{
  "status": "needs_clarification",
  "interpretation": {
    "decision_type": "Reschedule",
    "program_id": null,
    "root_work_id": null,
    "deliverable": null,
    "reverses_id": null,
    "instruction": "push it by a week",
    "visibility": null,
    "missing": [
      "program_id",
      "deliverable"
    ],
    "confidence": 0.3,
    "source": "llm"
  },
  "questions": [
    "Which program does this apply to?",
    "Which deliverable (e.g. Build, QA, Launch assets) is changing?"
  ]
}
```

### contracts/fixtures/error_invalid_transition.json
```json
{
  "error": {
    "code": "invalid_transition",
    "message": "Cannot go from Pending to Completed.",
    "details": {
      "from": "Pending",
      "to": "Completed",
      "allowed": [
        "Acknowledged",
        "Blocked"
      ]
    }
  }
}
```