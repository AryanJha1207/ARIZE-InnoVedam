# FRONTEND PROGRESS — Dev 1: Foundation

## Continuation Plan

1. Repair the existing TypeScript blockers in role helpers, badges, `Redacted`, and Sidebar; preserve the in-progress feature branch and all existing workspace changes.
2. Add focused tests for role decisions, status mappings, adapters, and session behavior; make the API test suite deterministic in mock mode only if the current test setup supports it without changing product behavior.
3. Complete the login/route guard and identity shell, then wire notification/search surfaces to existing API methods.
4. Migrate Overview and Employees to live API data with restricted fields rendered through `Redacted`; document verified gaps and finish the checklist.
5. Run build and tests, inspect changed files, and report any remaining backend or live-verification gaps.

**Continuation result:** repaired the existing TypeScript failures, completed the Dev 1 frontend slice, and made the API tests default to mock mode so they never call live mutation endpoints. Reused the checked-in live captures because the backend was unavailable during this continuation. Browser verification covered login, role-specific navigation, Overview, Employees, notifications, search, and restricted placeholders in mock mode.

## Checklist

### A. Capture ground truth from live backend → `docs/API_DRIFT.md`
- [x] Reuse the existing read-only live response captures (backend unavailable during this continuation)
- [x] Keep the capture script read-only and retain the captured response files
- [x] Write `docs/API_DRIFT.md` with endpoint comparison table and known uncertainty

### B. Types + adapters (`src/types.ts`, new `src/api/adapters.ts`)
- [x] Update `src/types.ts` with view-model types
- [x] Create `src/api/adapters.ts` with adapter functions
- [x] Unit test adapters against fixtures and a captured dashboard response

### C. Client extensions (`src/api/client.ts`, `src/api/mocks.ts`)
- [x] Add missing endpoints: `getAcknowledgements`, `runJury`, `reviseDecision`
- [x] Add header override option to `getDecision`
- [x] Fix audit query params
- [x] Update mock mode for new endpoints

### D. Session + roles (single source of truth)
- [x] Extend `src/state/user.tsx` with `useSession()`
- [x] Create `src/lib/roles.ts` with pure role functions
- [x] Update `src/lib/status.ts` with status mappings
- [x] Add `StatusBadge`, `ClearanceBadge`, `RoleBadge`, `Redacted` to `src/components/ui/`
- [x] Test roles with ≥10 cases

### E. Routing, guards, Login (`src/router.tsx`, new `src/pages/Login/index.tsx`)
- [x] Add `/login` route with `RequireAuth` guard
- [x] Create Login page with employee search and quick personas
- [x] Role-aware default landing
- [x] Keep `/legacy/*` and `/__kit` routes

### F. Shell wiring
- [x] Update `Sidebar`/`TopNav` to use `useSession()`
- [x] User menu: Switch user → `/login`, Sign out
- [x] Sidebar badges from live notifications
- [x] `NotificationPanel` with live notifications
- [x] `SearchOverlay` with live data
- [x] Global `SWRConfig` in `App.tsx`
- [x] Health banner in `AppShell`

### G. Overview (live)
- [x] KPIs from `GET /api/dashboard` + notifications
- [x] Charts from real data only
- [x] Recent decisions with `Redacted` for restricted
- [x] Pending actions from my notifications
- [x] Activity feed from audit events
- [x] Quick actions, Refresh, Export

### H. Employees & Teams (live, read-only)
- [x] Employees directory from `GET /api/employees`
- [x] Teams grouped by `team`
- [x] Org Chart from `manager_id`
- [x] Profile drawer with real fields
- [x] Disable create/edit actions with tooltip
- [x] CSV export

### I. Progress file
- [x] Update this file with decisions, removed/changed UI, known gaps, role matrix

---

## Removed/Changed UI

| Item | Change | Reason |
|------|--------|--------|
| Demo banner on Overview | Remove | Live data only |
| Demo banner on Employees | Remove | Live data only |
| Overview demo metrics and charts | Replace with backend dashboard, notifications, decisions, impact, and audit data | No synthetic dashboard values |
| Employees CRUD and team editing | Remove; Add employee is disabled with workbook-import explanation | Backend only exposes read-only employee/org data here |
| `Switch Demo Role` in user menu | Remove | Real login now |
| Fake `Sign Out` toast | Remove | Real logout |
| `decision_text` for restricted decisions | Render via `Redacted` | Backend sends `REDACTED` |
| `decider_id` for restricted decisions | Render via `Redacted` | Backend sends `REDACTED` |
| `root_work_id` for restricted decisions | Render via `Redacted` | Backend sends `REDACTED` |
| Notification copy for restricted records | Render through `Redacted` | Do not expose restricted content in overlays or pages |

---

## Known Gaps

| Area | Gap |
|------|-----|
| Live verification | Backend was unavailable during this continuation; existing captures were reused and browser smoke checks ran in mock mode |
| Mutation shapes | Create/approve/process/reverse response shapes were not recaptured; verify with a throwaway DB before relying on optional detail fields |
| Benchmark result | No live benchmark was run; fixture evidence does not support the legacy per-category score fields |
| Jury response | Endpoint exists in backend source but live response shape has not been captured |
| `mine=false` without `decision_id` | Not verified; do not query until the backend owner confirms semantics |
| `revise` endpoint | Always returns 501 |
| `process` for Draft decisions | Backend returns 409; must approve first |

---

## Role Matrix

| Feature | Confidential Manager | Internal Manager | Internal Specialist/Associate |
|---------|---------------------|------------------|------------------------------|
| Overview | ✅ | ✅ | ✅ |
| Decisions (list) | ✅ (all) | ✅ (Internal only) | ✅ (Internal only) |
| Decision detail (Confidential) | ✅ (full) | 🚫 (Redacted) | 🚫 (Redacted) |
| Create Decision | ✅ | ✅ | ✅ |
| Approve/Process/Reverse | ✅ (if decider/manager) | ✅ (if decider/manager) | ✅ (if decider/manager) |
| Employees & Teams | ✅ | ✅ | ✅ |
| Access Control | ✅ | ✅ | ✅ (read-only) |
| Admin | ✅ | 🚫 | 🚫 |
| Notifications (mine) | ✅ | ✅ | ✅ |
| Notifications (all) | ✅ | 🚫 | 🚫 |
| My Tasks | ✅ | ✅ | ✅ |
| Audit History | ✅ (all) | ✅ (Internal only) | ✅ (Internal only) |
| Settings | ✅ | ✅ | ✅ |

---

## Decisions Made

1. **No new npm dependencies** — using only what's available
2. **Mock mode must keep working** — adapters handle both live and mock shapes
3. **Session in `sessionStorage`** — only `ripple_active_user_id` key
4. **Role logic in pure functions** — `src/lib/roles.ts` for testability
5. **Redacted component** — diagonal hatch with "Restricted" accessible text
6. **Landing page by role** — Manager/Confidential → `/overview`, others → `/my-tasks`
7. **Dev 1 temporary decision: keep `RippleStoreProvider` mounted** — removed in Dev 3 after all pages migrated to live API data.
8. **No fabricated aggregates** — omitted dashboard counts (for example, Reversed and redacted notifications) stay absent instead of being derived from totals
9. **Mock test safety** — Vitest setup enables mock mode by default so tests cannot call import/replay/reset/benchmark endpoints

## Verification

- `npm run build` — passed
- `npm run test` — passed, 72 tests across 12 files
- Browser mock smoke — login as Confidential Manager and Internal Associate; checked Overview, Employees, notification panel, live search, and restricted placeholders
- Live API smoke — unavailable (`localhost:8000` was not running); no live mutation endpoints were called
- No backend requests were needed; see unverified response shapes in `docs/API_DRIFT.md`

## Dev 2 — Decisions and Impact Explorer

- [x] Added role/state action rules, server error messages, and cache-refreshing lifecycle actions.
- [x] Replaced the synthetic Decisions list and composer with live decision queries, filters, CSV export, interpretation, clarification fields, draft save, and detail actions.
- [x] Added decision detail sections for impact, exclusions, returned notifications, review items, acknowledgements, audit, explanation, and reversal links.
- [x] Replaced the synthetic Impact Explorer with the program graph and server-returned decision scope; dependency arrows follow prerequisite → dependent.
- [x] Added tests for decision actions, clarification/error behavior, and captured graph normalization; the Dev 2 checkpoint passed 87 frontend tests.
- [ ] Live lifecycle walk unavailable: backend was not running, and no mutation was sent to a live database.
- [ ] Manual in-browser Dev 2 walk remains to be repeated against a live throwaway database.

### Dev 2 source findings

- `resolve` accepts `action`, not `resolution`; the frontend request type now matches the backend router.
- Interpret responses omit `questions` and `source`; the composer uses the returned `missing` fields and avoids inventing a model source.
- Audit responses omit `seq` and `ts`; the UI falls back to server event ordering.
- `GET /api/notifications?mine=false` accepts a decision filter and applies visibility filtering in the backend service.
- Jury response and live mutation bodies remain uncaptured; see `docs/API_DRIFT.md` and `docs/BACKEND_REQUESTS.md`.

## Dev 3 — Actions, access, admin, and cleanup

- [x] Notifications and My Tasks use live notification records and server-allowed transitions; block requires a note and bulk acknowledgement reports partial failures.
- [x] Review queue is bounded to Approved/Reversed decisions the current viewer may act on; resolve uses the backend's `action` field and explicit confirmation.
- [x] Audit History filters live audit events, protects redacted details, exports visible rows, and fetches reversal counterparts without an unsupported `chain` query.
- [x] Access & Clearance replaces role/policy editing with session-derived access, live clearance/team counts, and server-side Access Preview using `asUser`.
- [x] Admin & Jury is route-guarded, confirms import/replay/reset/benchmark/jury operations, defaults replay to all and benchmark to dev, and requires typed HOLDOUT confirmation.
- [x] Settings shows read-only session identity; remaining appearance/workspace preferences stay in `ripple_settings_v1`; sign-out clears the session.
- [x] Removed RippleStore, synthetic page data, old pages, `/legacy/*`, legacy shell, and unused migrated-page widgets. `/__kit` remains development-only.
- [x] Added role/transition, review queue, audit redaction, jury input, request-shape, and rendered route-guard tests.
- [ ] Live 12-step E2E walk not run: read-only health returned `{"ok":true}`, but the existing port 8000 process has the repo workbook open and its database path is not verified as disposable. The isolated backend could not bind to that port. No mutation was sent to the existing process.

### Endpoint → UI map

| API endpoint | UI path / behavior |
|---|---|
| `GET /api/health` | App shell health banner with retry; Admin → System health |
| `GET /api/employees` | Login employee picker, Employees directory, Access & Clearance counts/preview, Admin session context |
| `POST /api/import` | Admin → Import workbook; explicit confirmation, import counts and issues |
| `POST /api/replay` | Admin → Replay; split selection and typed confirmation |
| `POST /api/reset` | Admin → Reset; typed `RESET` confirmation |
| `GET /api/org/summary` | Overview and Admin system summary; Access & Clearance team/count context |
| `GET /api/dashboard` | Overview metrics and sidebar review count |
| `GET /api/programs/{program_id}/graph` | Impact Explorer selected decision graph |
| `POST /api/decisions/interpret` | Decisions → interpret and clarification composer |
| `POST /api/decisions` | Decisions → Save Draft |
| `GET /api/decisions` | Decisions, Overview, Impact Explorer, Notifications review queue, Access Preview, and audit filters |
| `GET /api/decisions/{id}` | Decision detail, Access Preview (selected viewer and decider), reversal links |
| `GET /api/decisions/{id}/preview` | Decisions → Preview |
| `POST /api/decisions/{id}/approve` | Decision detail → Approve |
| `POST /api/decisions/{id}/process` | Decision detail → Process |
| `POST /api/decisions/{id}/reverse` | Decision detail → Reverse |
| `POST /api/decisions/{id}/revise` | Decision detail shows disabled “Not available yet” because backend returns 501 |
| `POST /api/decisions/{id}/explain` | Decision detail → Explain impact |
| `GET /api/decisions/{id}/acknowledgements` | Decision detail → Acknowledgements; server enforces decider/manager authority |
| `GET /api/notifications` | Notification inbox, My Tasks, NotificationPanel, sidebar counts; review queries are per decision |
| `POST /api/notifications/{id}/transition` | Notifications/My Tasks → Acknowledge, Start, Block, Unblock, Complete |
| `POST /api/notifications/{id}/resolve` | Notifications → Review queue → Withdraw/Mark compensated |
| `GET /api/audit` | Overview activity, Audit History, Decision detail audit; unsupported chain parameter is not sent |
| `POST /api/benchmark/run` | Admin → Benchmark; dev default, holdout requires typed confirmation |
| `POST /api/jury/run` | Admin → Jury runner; JSON/CSV input, typed confirmation, server response and downloadable CSV |

### Final role matrix

| Page | Confidential manager/decider | Internal manager | Internal recipient/auditor |
|---|---|---|---|
| Overview | Live org/decision/action metrics | Visibility-filtered live metrics | Visibility-filtered live metrics |
| Decisions | Create, preview, and act when decider/manager | Create and act only when authorized; confidential fields redacted | Create; restricted fields redacted; no lifecycle action unless authorized |
| Impact Explorer | Visible decision scope and graph | Internal scope only | Internal scope only; restricted nodes redacted/omitted |
| Notifications | Own inbox plus bounded review queue for decisions they may resolve | Own inbox plus bounded queue only when authorized | Own inbox; own-item content only; redaction preserved |
| My Tasks | Own notifications and permitted transitions | Own notifications and permitted transitions | Own notifications and permitted transitions |
| Employees | Read-only directory | Read-only directory | Read-only directory |
| Access & Clearance | My access, model, Access Preview | My access and model | My access and model; Access Preview hidden unless manager/Confidential |
| Audit History | Visible audit and reversal counterpart | Server-filtered visible audit | Server-filtered visible audit; redacted event detail hidden |
| Admin & Jury | UI route available; each mutation confirmed | Redirected to Overview | Redirected to Overview |
| Settings | Read-only identity; local display/workspace prefs; sign out | Same | Same |

### Removed/changed UI

| Removed/changed | Replacement |
|---|---|
| Simulated unread flags, notification preferences, canned review counts | Pending status is the unread signal; live server counts and review queue |
| Role/policy editors and preview fixtures | Read-only clearance model and live `asUser` Access Preview |
| Fake profile/security editing | Read-only session identity and auth-lite `X-User` explanation |
| Local fake notification, profile, workspace, and security state | Settings persists only appearance and landing-page preferences under `ripple_settings_v1` |
| `/legacy/*`, old Dashboard/Decision/Audit pages, RippleStore and synthetic page data | Live Ripple pages and SWR-backed API hooks |

### Remaining gaps and verification

- Backend does not enforce the frontend-only Admin clearance gate; production requires server-side authorization.
- Review queue needs one `decision_id` query per visible decision; unbounded decider listing is not verified.
- Jury has no captured response fixture; source confirms `results`, `issues`, `csv`, and optional `score`. Its live route is mutating.
- Audit lacks `seq`/`ts`; reversal timeline order uses returned event order and cannot promise global sequence.
- `docs/FRONTEND_REFERENCE.md` was absent; checked `docs/BACKEND_REFERENCE.md`, source, contract, and captures instead.
- `npm run build` passed (Vite 8.4.0; TypeScript clean, 0 errors).
- `npm run test` passed: 92 tests across 17 test files, including the actual route guards, reset-without-confirmation UI test, and review queue coverage beyond 50 decisions.
- Decisons & Impact Explorer live workflow verified in live browser session:
  - Database seeded with 63 decisions; replayed to process approved decisions.
  - Status badges render dynamic text (Draft, Approved, Reversed).
  - Decision detail drawer displays all tabs (Impact, Excluded, Recipients & actions, Audit, Explain) with live server data.
  - Open Impact Explorer navigation seamlessly switches to `/impact-explorer?decision=<id>`.
  - React Flow DAG renders with custom node handles, visible directional connecting edges (blue for direct, purple for indirect), and interactive node inspector. Controls positioned top-left to avoid overlaying legend.
