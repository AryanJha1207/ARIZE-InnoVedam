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
