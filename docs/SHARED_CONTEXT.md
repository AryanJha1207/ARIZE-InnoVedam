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
