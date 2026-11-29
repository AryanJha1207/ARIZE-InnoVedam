# API Drift Report — backend captures vs fixtures and view models

The captures in `frontend/src/api/__captured__/` were recorded on 2026-11-29 against `http://localhost:8000`. During the Dev 3 pass, a read-only health request returned `{"ok":true}`. The existing process had the repository workbook open and its database path could not be confirmed as disposable, so captures were reused and no mutation or benchmark endpoint was called.

## Endpoint comparison

| Endpoint | Fixture / declared shape | Captured backend shape | Adapter or note |
|---|---|---|---|
| `GET /api/health` | `{ ok: boolean }` | `{ ok: true }` | Direct |
| `GET /api/employees` | `Employee[]` | Same fields and 30 rows | Direct |
| `GET /api/org/summary` | Fixture uses `total_employees`, `total_work_items`, `total_dependencies`, `total_decisions`; `programs` is `string[]` | Same flat fields | `toOrgSummary` maps totals and program IDs; fixture has no per-program work-item counts |
| `GET /api/dashboard` | Flat totals/status counts | Same fields; user-dependent counts (`actions_pending: 3`, `actions_withdrawn: 0` in the capture vs fixture `202`/`19`) | `toDashboard` maps available counts only; it does not infer a Reversed count or redacted-notification count |
| `GET /api/decisions` | Flat rows use `decision_text` | Live rows include `text`; restricted rows replace text/root/decider with redacted values | `toDecisionSummary` normalizes both and enforces viewer clearance |
| `GET /api/decisions/{id}` | Fixture is flat with `decision_text`, `impacts`, `notifications`, `audit_events` | Live response is flat, adds `text`, `excluded`, `review_items`, `insights`, `recipients`, `reverses`, `reversed_by`, and `note` | `toDecisionDetail` maps flat live/fixture rows into nested view model |
| `GET /api/decisions/{id}/preview` | Flat fixture | Flat live response; may contain impact and insight data | `toDecisionDetail`; capture data is decision-dependent |
| `POST /api/decisions` | Flat decision fixture | Mutation response shape not recaptured in this continuation | Client adapts to the same detail view model; verify against throwaway DB before relying on all optional fields |
| `POST /api/decisions/{id}/approve` | Flat fixture | Mutation response shape not recaptured | Client adapts to detail view model |
| `POST /api/decisions/{id}/process` | Flat fixture | Mutation response shape not recaptured | Client adapts to detail view model; Draft returns 409 until approved |
| `POST /api/decisions/{id}/reverse` | Flat fixture | Mutation response shape not recaptured | Client adapts to detail view model |
| `POST /api/decisions/{id}/revise` | Fixture implies a result | Backend returns 501 | Client raises `ApiError`; known backend limitation |
| `POST /api/decisions/{id}/explain` | Fixture uses `summary`, counts, and `reasons` | Captured response uses the same fields | `toExplain` maps `summary` into the UI's `text`; no source is supplied |
| `POST /api/decisions/interpret` | Flat fields and `confidence` | Same flat shape; captured confidence was `1` | `toInterpretResult` wraps it; source/questions are absent in backend response |
| `GET /api/decisions/{id}/acknowledgements` | No fixture | Internal non-decider capture returned 403 | `getAcknowledgements`; server enforces authority |
| `GET /api/programs/{id}/graph` | `ProgramGraph` fixture uses `work_id`/`deliverable` | Capture uses `id`/`label` with the same node values and prerequisite→dependent edges | `toGraph` maps the live fields into `work_id`/`deliverable`; restricted markers suppress label, owner and team |
| `GET /api/notifications` | Fixture rows omit some optional timestamps/message fields | Captured `mine=true` response was an empty list for the selected employee | `toNotification` currently passes through; UI tolerates absent fixture fields |
| `POST /api/notifications/{id}/transition` | Fixture response | Mutation response not recaptured | Client adapts notification response; server is authoritative |
| `POST /api/notifications/{id}/resolve` | Fixture response | Mutation response not recaptured | Client adapts notification response; server is authoritative |
| `GET /api/audit` | Fixture rows omit `seq` and `ts` | Captured rows are event/actor/detail objects; `chain` is not accepted | Client sends only `decision_id` and `limit`; `seq` and `ts` are optional in the view model |
| `POST /api/jury/run` | No fixture | Not captured | Mock mode returns `ApiError(501)`; live shape remains unverified |
| `POST /api/benchmark/run` | Fixture has `total_decisions`, aggregate precision/recall/F1, redaction accuracy, and details | Not captured; no benchmark was run | Current legacy `BenchmarkResult` view model has more fields than fixture evidence supports; do not infer per-category scores |
| `POST /api/import`, `/api/replay`, `/api/reset` | Fixtures contain example results | Not called against live backend in this continuation | Mutating endpoints; tests run with mocks |

## Dev 2–3 source verification

- `GET /api/notifications?mine=false` accepts an optional `decision_id` and `status`. The backend source applies `visible_notifications` per decision; the UI bounds review-queue queries to visible Approved/Reversed decisions and includes `decision_id`.
- `POST /api/notifications/{id}/resolve` accepts `{ "action": "withdraw" | "compensated", "note"?: string }`. The backend router calls the field `action`; the prior frontend type used `resolution` and has been corrected.
- `POST /api/jury/run` accepts `{ "rows": list[object], "key"?: object }`. Its response contains `results`, `issues`, `csv`, and optional `score`. Source inspection confirms the route exists; there is still no captured live response or fixture.
- The jury route can create decision rows and run impact/reversal processing. The UI therefore requires an explicit typed confirmation before the call.
- The audit response model and current captures omit `seq` and `ts`. The UI supports those values when returned, falls back to event order otherwise, and cannot guarantee a globally sequenced reversal chain without backend fields.
- The interpretation response currently returns `missing` and `confidence`, but no `questions` or `source`; the composer displays missing-field prompts and labels the response as server-provided without claiming an LLM/template source.
- Admin access is a frontend route/nav guard only. The backend routes do not enforce the same clearance gate.
- The existing backend process was not confirmed to use a throwaway database. No import, replay, reset, benchmark, jury or lifecycle mutation was sent to it.

## Confirmed behavior and open claims

| Claim | Evidence |
|---|---|
| Audit `?chain=` is supported | False; backend router accepts `decision_id` and `limit` only |
| `mine=false` without `decision_id` is safe/valid | Unverified; not called |
| `process` is limited to the decider or the decider's manager | Confirmed in backend auth/router contract; Draft processing returns 409 |
| Revision is available | False; route returns 501 |
| Restricted decision details can be expanded from fixture data | False; mock fixtures do not contain the missing confidential fields, so they remain redacted |
| Error codes include 400 `bad_request` | Confirmed by prior capture notes for an invalid split; not re-exercised here |

## Adapter behavior

- `toDashboard` maps only the fields the backend returns. Dashboard counts are viewer-dependent.
- `toDecisionSummary` and `toDecisionDetail` accept the flat fixture fields and the flat live fields. Restricted text, decider, root, impacts, and related fields stay redacted for Internal viewers.
- `toOrgSummary` maps `total_*` counters and program ID strings to the UI shape. Work-item counts per program are not present in the evidence.
- `toInterpretResult` and `toExplain` normalize the fixture/live field names. They leave unavailable source labels and questions unset/empty.
- Notifications and audit fixtures omit fields that live responses may include; optional view-model fields preserve that absence rather than fabricating timestamps or sequence IDs.
- Benchmark and jury live responses remain unverified. Do not infer absent result fields from fixtures.
