# TEAM PLAN — 5 people, 24 hours, zero merge conflicts

Team: **B1, B2, B3** (backend) · **F1, F2** (frontend). Names are filled in by you; every person gets one standalone prompt file from `docs/ai_prompts/` (see §6).

## 1. Who does what

| Person | Focus | Marks they protect | Heaviest risk |
|---|---|---|---|
| **B1** Core engine | Pure rules R1–R5: ingest/validation, impact (direct+indirect), recipients, redaction, reversal plan, revision diff | affected stakeholders (3), indirect impact (2), reversal/draft (2) | misreading a rule (direction, closed items) |
| **B2** API & integration | SQLite, FastAPI, lifecycle, action tracking, **restricted-view layer**, audit, contract owner, integrator | communication (2), confidentiality/efficiency (1), traceability | leaking confidential data through a side endpoint |
| **B3** Language & evaluation | Interpreter (+clarification), optional LLM, independent oracle & benchmark, split guardian | decision intake, benchmark confidence | LLM overreach; evaluating on the holdout early |
| **F1** Frontend lead | Shell, API client + mock mode, Decision screen (submit/interpret/draft/approve/reverse), Dashboard, Audit, Admin | demo of intake/draft/approval/reversal | blocking F2 — publish foundation in 2h |
| **F2** Frontend | Impact Explorer (React Flow), Action Centre (ack/progress, redaction, corrections) | visible evidence for impact + redaction + status | edge direction; rendering restricted nodes |

## 2. Why this split has no conflicts

1. **Disjoint files.** Every path has exactly one owner (full map: `SHARED_CONTEXT.md` §8). Nobody edits a file they do not own.
2. **Contract first.** `schemas.py` ↔ `types.ts` ↔ `API_CONTRACT.md` ↔ `fixtures/` are frozen and already exist. Frontend codes against fixtures; backend codes against schemas.
3. **Stubs with frozen signatures** for every cross-person call, already in the repo:

```
B1 core ──pure functions──▶ B2 services ──HTTP──▶ F1/F2
B3 interpret/llm/benchmark ──4 function signatures──▶ B2 (called from services/routers)
B2 services.decisions.get_decision_detail ──▶ B3 api/ai.py (explain)
F1 api client + useCurrentUser + common components ──▶ F2
```
4. **Plug-in routers.** B2's `main.py` auto-includes every `app/api/*.py` that exposes `router`, so B3's `api/ai.py` needs no edit to B2's files.
5. **Mock-first integration.** B2 serves fixtures over HTTP in hour 1 (`MOCK_API=1`), so F1/F2 integrate against real URLs immediately.
6. **Independent verification.** B3's oracle never imports B1's code; B1 reviews B2/B3 for rule misreadings; F2 and B2 cross-check redaction with the fixtures.

## 3. Timeline (relative hours)

| Hours | B1 | B2 | B3 | F1 | F2 |
|---|---|---|---|---|---|
| **0–1** | read repo, run tests, edge-case tests | **FastAPI skeleton + mock mode**, X-User, error format, router auto-discovery | extend parser, tests on 60 texts | Vite scaffold, client + mock mode | read fixtures, install React Flow, static graph with fixture |
| **1–2** | `validate_org`, load from bytes | SQLite schema, import | clarification questions, paraphrase fixtures | `useCurrentUser`, Layout, common components → **tell F2** | Impact page skeleton |
| **2–6** | policy hardening, revision diff | decisions create/get/list, approve/process | oracle + benchmark runner + mutation tests | Decision screen (interpret → draft → approve) | Impact Explorer full (node states, side panel) |
| **6–8** | golden numbers handed to B2 | reverse, notifications/transition | LLM adapter + fallback | Preview, reverse, explain | Action Centre list + transitions |
| **8** | **CHECKPOINT 1 — FE ↔ real API: draft → approve → notifications visible** | | | | |
| **8–12** | edge-condition hook, pair review | **visibility.py (restricted view)**, audit, dashboard, graph, replay/reset | polish/explain with guards | Dashboard, Audit | Action Centre statuses, manager view |
| **12–16** | support B2 golden tests | golden tests vs reference numbers + fixtures | dev benchmark; fix interpreter gaps | Admin/benchmark panel, error handling | Redaction visuals, corrections linking |
| **16** | **CHECKPOINT 2 — full demo flow end-to-end on real API; dev benchmark ≥ target** | | | | |
| **16–20** | review, bugfix | resolve/review queue, revise (stretch), run docs | **holdout run (once)** at freeze, record result | polish, responsive, a11y | polish, demo support |
| **20–22** | **FREEZE (only bug fixes with 2 approvals)** — rehearse demo twice | | | | |
| **22–24** | buffer, README, screenshots, backup video of the demo | | | | |

## 4. Merge & branch protocol

- `main` always runs (`pytest` green, `npm run build` green). Branches `be1/…`, `be2/…`, `be3/…`, `fe1/…`, `fe2/…`; PRs < 300 lines; rebase before PR.
- Merge order when several PRs are pending: **B1 → B2 → B3 → F1 → F2**.
- A contract change = one PR touching `schemas.py`, `types.ts`, `API_CONTRACT.md`, `fixtures/` (regenerated) — approved by **B2 and F1**; announce in the team chat before merging.
- Daily-style sync: 5-minute check at H4, H8, H12, H16, H20 (what's merged, what's blocked).
- The **holdout** (12 decisions) is run once, by B3, at the freeze. Nobody tunes on it afterwards.

## 5. Definition of done (per feature)
Tests included · matches the contract (shape-identical in mock and real mode) · no confidential leak in restricted view · audit event written for every state change · works with `LLM_ENABLED=0` and no network.

## 6. How to use the AI prompt files

`docs/ai_prompts/PROMPT_<ROLE>.md` — one per person; each is **self-contained** (shared context + API contract + the person's role brief + the code contract they need). Workflow for each person:

1. Open your AI tool (Claude Code, Cursor, etc.) **inside the repo** and paste/attach your `PROMPT_<ROLE>.md` as the first message (or put it in the tool's project instructions file, e.g. `CLAUDE.md`/`.cursorrules`, in your own working copy — do not commit it to shared paths).
2. Ask the AI to start with "Deliverables → H0–…" in order, and to run the tests before and after each change.
3. If the AI proposes editing a file you do not own, stop: raise it with the owner.

Regenerate all prompts after any contract change: `python tools/build_prompts.py`.

## 7. Top risks and mitigations

| Risk | Mitigation |
|---|---|
| Frontend blocked by backend | Fixtures + mock mode + B2's static server in hour 1 |
| Confidential data leaks via a secondary endpoint | Single `visibility.py`; golden tests grep restricted responses for text/root/decider |
| Rule misreading copied into engine **and** oracle | B3 writes oracle independently from the Rules text; B1 referees; hand-checked cases |
| LLM errors/offline | Everything deterministic by default; LLM only polishes redacted text; validated JSON for interpretation |
| Overfitting to the workbook | No lookup tables; holdout run once; tests on synthetic graphs |
| Late integration | Checkpoints at H8 and H16; `main` always runnable |
| Jury data surprises (draft reversal target, closed root, free text) | Covered by tests (B1) and paraphrase set (B3); review-queue path instead of guessing |
