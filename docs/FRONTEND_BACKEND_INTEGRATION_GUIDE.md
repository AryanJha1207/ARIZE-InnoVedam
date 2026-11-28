# Ripple Frontend–Backend Integration Guide (F1 + F2)

**Source of truth:** the checked-in FastAPI routes and Pydantic schemas on `integration/backend-b1-b2-b3`. This guide records the frontend prompts and frozen contract where they differ from the implementation. It does not change backend behavior or the contract.

## 1. Executive Summary

The backend is a single FastAPI application with SQLite persistence. Its normal mode exposes **23 registered API operations** under `/api`. Requests use JSON except optional multipart workbook upload. Protected routes use `X-User: <employee_id>`; the server resolves that ID to an employee and derives clearance from the database.

F1 should build the shared API client and current-user state against the actual schemas in [backend/app/schemas.py](../backend/app/schemas.py). F2 should consume that client and state. There is no `frontend/` directory or checked-in `frontend/src/types.ts` in this checkout, so no frontend integration or build is claimed.

The frontend prompts and v1 API contract have material shape differences from the live response models: decision detail is flat, interpretation is a bare result, restricted graph nodes are omitted, notification content varies by redaction, resolve uses `action`, and the revision endpoint returns 501. Use the actual backend shapes below and coordinate any contract change with B2 and F1.

## 2. Project Architecture

```mermaid
flowchart LR
  F1[F1: shell, client, state, decision flow] -->|REST JSON + X-User| API[FastAPI modular monolith]
  F2[F2: Impact Explorer, Action Centre] -->|shared F1 client/state| F1
  API --> B2[B2: auth, visibility, services, persistence]
  B2 --> B1[B1: deterministic core rules]
  B2 --> B3[B3: interpretation, optional LLM, explanation, benchmark]
  B2 --> DB[(SQLite)]
```

This is one backend process, not separate B1/B2/B3 services. The browser must call the FastAPI API, never import or reproduce Python core rules.

## 3. Backend Module Overview (B1/B2/B3)

| Owner | Actual responsibilities | Integration boundary |
|---|---|---|
| B1 | Workbook ingestion/validation, deterministic impact traversal, recipient selection, safe content, lifecycle/reversal/revision planning, in-memory engine | `backend/app/core/`; B2 adapts DB models through `services/core_adapter.py` and calls B1 through services |
| B2 | FastAPI application, SQLite, repository, authentication, authorization, visibility filtering, persistence, lifecycle orchestration, audit, non-AI routers | `backend/app/main.py`, `db.py`, `repo.py`, `services/`, `api/` |
| B3 | Text interpretation, optional Gemini adapter, polishing/explanations, split and benchmark oracle/runner, AI router | `backend/app/interpret/`, `llm/`, `benchmark/`, `split.py`, `api/ai.py` |

The LLM may interpret text or optionally polish permitted copy. It does not approve decisions, calculate scope, select recipients, change status, or persist state.

## 4. Frontend Ownership Overview (F1/F2)

The supplied `PROMPT_F1.md` assigns F1 the app shell, API client, shared types/state/components, Dashboard, Decision flow, Audit and Admin pages. The supplied `PROMPT_F2.md` assigns F2 Impact Explorer, Action Centre, and their graph/action components. Both prompts were supplied from Downloads and are not checked into this repository. F1 owns routes and shared interfaces; F2 consumes them.

| Owner | Owns | Must not own |
|---|---|---|
| F1 | `frontend/src/{main.tsx,App.tsx,router.tsx,theme.css,types.ts}`, `src/api/**`, `src/state/**`, `src/components/common/**`, Dashboard/Decision/Audit/Admin pages | F2 pages/components, backend, contracts without coordinated change |
| F2 | `src/pages/Impact/**`, `src/pages/Actions/**`, `src/components/graph/**`, `src/components/actions/**` | API client, shared state/types/common components, routing, backend, contracts |

F2 must use F1's `api`, `useCurrentUser()`, types, and common components. It must not create another API client. F1 and F2 do not edit backend modules or frozen contracts as part of frontend work; request coordinated changes from B2. Both frontend teams must render server-filtered values as received and must not infer hidden values.

## 5. Local Setup and Environment Configuration

### Backend setup

Python 3.11+ is the documented baseline. The acceptance run used Python 3.14.7. From repository root:

```bash
python3.11 -m venv backend/.venv
source backend/.venv/bin/activate
python -m pip install -r requirements.txt -r backend/requirements-dev.txt
cp .env.example .env  # optional convenience only; the app does not load .env
export DB_PATH=ripple.db MOCK_API=0 LLM_ENABLED=0
```

For frontend live mode, F1's prompt proposes `VITE_API_URL=http://localhost:8000` and `VITE_USE_MOCKS=0`; for prompt-defined fixture mode use `VITE_USE_MOCKS=1`. These are client conventions, not backend-read variables. Backend mock mode can be started separately with `MOCK_API=1 uvicorn app.main:app --reload --host 127.0.0.1 --port 8000`.

From `backend/`, launch with Uvicorn's default host/port explicitly stated:

```bash
cd backend
source .venv/bin/activate
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Uvicorn's local URL/port is `http://127.0.0.1:8000`; the contract and frontend prompt use the equivalent base `http://localhost:8000`. Omit `DB_PATH` to use root `ripple.db`; relative `DB_PATH` values resolve against repository root by `db_path()`. On app startup, the DB is initialized and the bundled `data/PS02_Ripple_Effect.xlsx` is imported only if the employee table is empty. FastAPI docs are at `http://127.0.0.1:8000/docs`; OpenAPI JSON is `/openapi.json`.

Useful checks:

```bash
curl http://127.0.0.1:8000/api/health
curl http://127.0.0.1:8000/api/employees
curl -H 'X-User: E001' http://127.0.0.1:8000/api/dashboard
cd backend && .venv/bin/python -m pytest -q
```

### Actual backend environment variables

These are all `os.getenv`/`os.environ` reads under `backend/app` at inspection time. The backend does not read a host, port, CORS, workbook, or benchmark environment variable.

| Name | Default / format | Required and missing/invalid behavior | Reader and effect |
|---|---|---|---|
| `DB_PATH` | `ripple.db`; path string | Optional. Relative values resolve from repository root; absolute values are used as given. | `app/db.py`; selects SQLite file. |
| `MOCK_API` | `0`; only exact string `1` enables | Optional. Other/missing values use DB-backed app. | `app/main.py`; mock routes replace normal DB routes. |
| `LLM_ENABLED` | `0`; only exact string `1` enables | Optional; absent/other values keep deterministic behavior. | Interpreter, messaging, LLM adapter. |
| `LLM_PROVIDER` | `gemini`; case-normalized | Only relevant when enabled. Unsupported/empty provider prevents model use. | `app/llm/adapter.py`. |
| `GEMINI_API_KEY` | Unset; secret string | Optional offline; preferred key for live Gemini. If empty, falls through to `LLM_API_KEY`; no key means no call. | Interpreter and adapter. |
| `LLM_API_KEY` | Unset; secret string | Optional fallback key. | Interpreter and adapter. |
| `LLM_MODEL` | `gemini-3.8-flash`; nonempty string | Optional; blank/missing uses default. | `app/llm/adapter.py`. |
| `LLM_TIMEOUT_SECONDS` | `10.0`; float | Optional; invalid/missing uses 10 seconds, values clamp to at least 0.1 seconds. | `app/llm/adapter.py`. |

Live Gemini additionally requires `python -m pip install -r backend/requirements-llm.txt`, `LLM_ENABLED=1`, and a key. Never commit keys. Offline mode requires no key/SDK.

### Frontend development configuration (prompt proposal, not implemented here)

F1's prompt calls for `VITE_API_URL` defaulting to `http://localhost:8000` and `VITE_USE_MOCKS=1` to use fixture-backed client responses. No frontend source or Vite config is checked in, so these variables are not confirmed as currently consumed. The backend CORS middleware allows exactly `http://localhost:5173`, all methods/headers, and no credentials. `http://127.0.0.1:5173` is not in that allowlist. Backend host/port are Uvicorn CLI settings, not application environment variables.

`MOCK_API=1` is a distinct backend mode. It serves fixture functions and skips the DB/router discovery path; it is not the same switch as frontend `VITE_USE_MOCKS`. Fixture responses are not automatically validated through the live response models. The checked-in fixtures and implementation contain shape drift described below, so do not assume mock and live payloads are interchangeable without client-side normalization/contract agreement.

## 6. Authentication and Visibility

### Acting user

Except `GET /api/health` and `GET /api/employees`, routes are mounted with `require_user` and require `X-User: E012` (for example). The value must identify an imported employee; missing or unknown values produce 401. It is an MVP “view as” mechanism, **not** production authentication or SSO. The server loads that employee and clearance; the browser must not send a clearance value or decide clearance itself.

F1 should provide `useCurrentUser(): { user: Employee | null; setUserId(id: string): void }` as required by the F1/F2 prompts. The shared client should read the current employee for each request and set `X-User` automatically. When switching users, clear/refetch cached queries and do not show prior-user data while new requests are pending. F2 consumes the same hook; it does not maintain a second viewer state.

### Visibility rules actually enforced

- Clearance values are `Internal` and `Confidential`; Confidential ranks above Internal.
- Decision and root-work visibility both gate access. Unknown/missing records fail closed.
- Restricted decision summaries/details have masked text/type/decider/root. A restricted detail only exposes permitted owned impact, own notifications, safe reason/path values, and no excluded data/review items.
- Per-item visibility can further filter impacts, paths, exclusions, notifications, and graph output even when the decision is viewable.
- Notification listing with `mine=true` (default) returns only the viewer's own notices. `mine=false` is still visibility-filtered; a decider/manager can see eligible notices only when cleared.
- Redacted notification content uses safe context and the viewer's permitted items. Do not reconstruct decision text, names, item IDs, paths, or recipients omitted by the server. Treat `redacted: true` as a hard rendering boundary.
- Graph API removes confidential nodes and any incident edges. It does **not** send placeholder nodes, `restricted: true`, or null metadata.
- Audit event details are replaced with `{"redacted": true}` when relevant visibility fails.

**Always render the viewer-filtered API response as returned.** Never attempt to fetch or infer concealed source fields, even if another fixture or user session contains them.

Handle 401 by reselecting a valid user (and clear cached data), 403 with a permission message, 404 as unavailable/deleted, 409 by refreshing current state and showing `details.allowed` if present, and 422 by displaying validation/clarification messages. Do not display server stack traces or raw secrets.

## 7. Complete Backend API Reference

All protected operations below require `X-User`. Standard response errors use `{ "error": { "code": string, "message": string, "details": object } }`, except request-validation shape is also normalized to this envelope. Errors commonly include 401 `unauthenticated`, 403 `forbidden`, 404 `not_found`, 409 `conflict`, 422 `validation_error` or `needs_clarification`, 400 `bad_request`, 500 `internal_error`, and 501 `not_implemented`. There is no `invalid_transition` code in the current service; invalid transitions return 409 `conflict` and `details.allowed`.

Response fragments containing `...` below are explicitly illustrative fragments; they are not literal valid JSON payloads. Full examples are shown where fixtures provide one.

| # | Method and route | Auth / request | Success response example/schema | Frontend / behavior |
|---:|---|---|---|---|
| 1 | `GET /api/health` | Public; no body | `{"ok":true}` | F1 startup check. |
| 2 | `GET /api/employees` | Public; no body | `[{"employee_id":"E001","team":"Product","role":"Manager","manager_id":null,"clearance":"Internal"},...]` | F1 user selector. |
| 3 | `POST /api/import` | Protected; optional multipart `file` (workbook bytes); if omitted uses bundled workbook | `{"ok":true,"counts":{"employees":30,"work_items":120,"dependencies":132,"decisions":60,"rules":5},"issues":[]}` | F1 Admin. Replaces org data and clears derived state atomically. Invalid workbook → 422 `validation_error`. |
| 4 | `POST /api/replay` | Protected; JSON `{"split":"all"}`; `split` is `string`, defaults `all`, runtime values `all`, `dev`, `holdout` | `{"processed":54,"held_drafts":6}` | F1 Admin. Timestamp order; repeated replay is idempotent. Unknown split → 400; reversal target outside split → 422. |
| 5 | `POST /api/reset` | Protected; no body | `{"ok":true}` | F1 Admin. Clears derived state/UI decisions and restores imported workbook decision state. |
| 6 | `GET /api/org/summary` | Protected; no body | `{"total_employees":30,"total_work_items":120,"total_dependencies":132,"total_decisions":60,"teams":[...],"programs":[...]}` | F1 Dashboard/Admin. |
| 7 | `GET /api/dashboard` | Protected; no body | `{"decisions_total":60,"decisions_approved":54,"decisions_draft":6,"actions_pending":202,"actions_acknowledged":0,"actions_in_progress":0,"actions_completed":0,"actions_withdrawn":19,"review_required":0}` | F1 Dashboard. It does not contain `drafts_held` or redacted counts. |
| 8 | `GET /api/programs/{program_id}/graph` | Protected; path `program_id` | `{"program_id":"P008","nodes":[{"id":"W071","label":"W071: Scope","status":"Open","owner_id":"E002","team":"Product","visibility":"Internal","impact_kind":null}],"edges":[{"source":"W071","target":"W072","relationship":"requires"}]}` (arrays may have more rows) | F2 Impact Explorer. Unknown/empty program → 404. Edges point prerequisite → dependent. Hidden nodes/incident edges are omitted. |
| 9 | `POST /api/decisions/interpret` | Protected; `{"text":string,"visibility"?:"Internal"|"Confidential"|null}` | Bare `InterpretResult`, e.g. `{"decision_type":"Suspend","program_id":"P008","root_work_id":"W080","deliverable":"Security review","reverses_id":null,"instruction":"move milestone by 5 working days","confidentiality_hint":"Confidential","missing":[],"confidence":0.98}` | F1 Decision entry; interpret is non-persistent. Clarifications are `missing` fields (not `status`/`questions`). |
| 10 | `POST /api/decisions` | Protected; `CreateDecisionRequest` below | HTTP 201 `DecisionDetail`; new record is Draft, `impacts:[]`, `notifications:[]` | F1 Decision. Missing required resolved program/root/type → 422 `needs_clarification` with `details.questions` and `details.interpretation`; invalid root/program → 422. |
| 11 | `GET /api/decisions` | Protected; optional `status`, `program_id` query strings | `[{"decision_id":"B001","timestamp":"2026-09-20 10:00:00","program_id":"P001","root_work_id":"W002","decider_id":"E006","decision_type":"Budget revision","status":"Approved","visibility":"Internal","reverses_id":null,"decision_text":"Budget revision: Build for program 01; apply revised operational instruction.","text":"Budget revision: Build for program 01; apply revised operational instruction."}]` | F1 Decision list; summaries are viewer filtered. |
| 12 | `GET /api/decisions/{decision_id}` | Protected; path ID | `DecisionDetail` | F1 and F2. 404 if missing; content is viewer filtered. |
| 13 | `GET /api/decisions/{decision_id}/preview` | Protected; path ID; no body | `DecisionDetail`; no notifications; note says preview only | F1 and F2. Read-only what-if. For unprocessed decisions computes impact; for processed decisions reuses stored impact. |
| 14 | `POST /api/decisions/{decision_id}/approve` | Protected; no body | `DecisionDetail` | F1. Only decider or manager; Draft only (otherwise conflict). Approval triggers core pipeline. Repeat is idempotent. |
| 15 | `POST /api/decisions/{decision_id}/process` | Protected; no body | `DecisionDetail` | F1/Admin replay support. Processes approved, unprocessed decision; Draft → 409. |
| 16 | `POST /api/decisions/{decision_id}/reverse` | Protected; optional JSON `{"text":string|null}` | `{"decision_id":"D002",...,"decision_type":"Reverse","status":"Approved","reverses_id":"B001"}` (`DecisionDetail` shape) | F1. Target must be approved/processed; only target decider/manager. Target becomes Reversed. |
| 17 | `POST /api/decisions/{decision_id}/revise` | Protected; optional `{text?:string|null,root_work_id?:string|null,program_id?:string|null}` | Currently HTTP 501 `not_implemented` | Unsupported; do not present as an available action. Contract fixture says 200, implementation is authoritative here. |
| 18 | `POST /api/decisions/{decision_id}/explain` | Protected; no body | `{"decision_id":"B008","summary":"...","affected_items_count":4,"recipients_count":3,"reasons":[...]}` | F1 Decision detail; F2 may link to F1's explanation action. Restricted details use deterministic explanation. |
| 19 | `GET /api/notifications` | Protected; optional `mine:boolean=true`, `decision_id`, `status` query | `[{"notification_id":"N0005","idempotency_key":"…","decision_id":"B001","recipient_id":"E012","kind":"action","work_ids":["W004"],"redacted":false,"content":{...},"status":"Acknowledged","supersedes_id":null}] | F2 Action Centre; F1 may show related decision notices. Recipient-scoped by default. |
| 20 | `POST /api/notifications/{notification_id}/transition` | Protected; `{to:string,note?:string|null}` | `Notification`, e.g. same object with `status:"Acknowledged"` | F2 Action Centre. Recipient only. Invalid transitions → 409 with `details.allowed`. |
| 21 | `POST /api/notifications/{notification_id}/resolve` | Protected; `{action:string,note?:string|null}`; action `withdraw` or `compensated` | `Notification`, status becomes `Withdrawn` or `Completed` | F2 manager/decider review. `ReviewRequired` only; `withdraw` → Withdrawn, `compensated` → Completed. |
| 22 | `GET /api/audit` | Protected; optional `decision_id`; `limit` int default 200, range 1–1000 | `[{"decision_id":"B008","event":"decision_received","actor":"E030","detail":{"status":"Approved"}}]` | F1 Audit. The current schema omits sequence and timestamp even though storage has them. |
| 23 | `POST /api/benchmark/run` | Protected; `{split?:"dev"|"holdout"|"all"}` default `dev` | `{"total_decisions":48,"precision":1.0,"recall":1.0,"f1":1.0,"redaction_accuracy":1.0,"details":{"split":"dev",...}}` | F1 Admin. Do not run holdout without final-run approval. Missing runner → 501. |

### Request shapes

```ts
type Visibility = "Internal" | "Confidential";
type DecisionType = "Budget revision" | "Reschedule" | "Cancel" | "Suspend" | "Scope change" | "Reverse" | "Other";
interface CreateDecisionRequest {
  text: string;
  visibility?: Visibility | null;
  program_id?: string | null;
  root_work_id?: string | null;
  decision_type?: DecisionType | null;
  reverses_id?: string | null;
}
interface TransitionRequest { to: string; note?: string | null }
interface ResolveRequest { action: string; note?: string | null }
```

`CreateDecisionRequest.text` is required. The optional structured values override interpreter suggestions. The server still verifies root/program and reversal target. The transition model uses plain `str`, but the service accepts only allowed transition edges; the resolve model also uses plain `str`, while service values are `withdraw`/`compensated`.

### Representative live response fragments

```json
{
  "decision_id": "D001", "timestamp": "2026-11-28T10:00:00",
  "program_id": "P008", "root_work_id": "W080", "decider_id": "E030",
  "decision_type": "Suspend", "status": "Draft", "visibility": "Confidential",
  "reverses_id": null, "decision_text": "Suspend: Security review for program 08; move milestone by 5 working days.",
  "text": "Suspend: Security review for program 08; move milestone by 5 working days.",
  "impacts": [], "notifications": [], "audit_events": [],
  "note": "Draft: no impact analysis or notifications were created.",
  "recipients": [], "reverses": null, "reversed_by": null, "excluded": [], "review_items": []
}
```

The live schema defaults the latter collections to `[]`; optional/default fields are serialized by the response model. Notification content is variant-shaped:

```json
{"redacted":true,"items":[{"work_id":"W074","deliverable":"Launch assets","program_id":"P008","due_date":"2026-10-15"}],"safe_context":"A confidential decision affects the work items listed. Review them with your manager.","message":"A confidential decision affects the work items listed. Review them with your manager."}
```

```json
{"redacted":false,"decision_type":"Budget revision","decision_text":"Budget revision: Build for program 01; apply revised operational instruction.","decider_id":"E006","work_ids":["W004"],"message":"A decision affects your work. Please review and act (Budget revision, decided by E006). Items: W004 Build (due 2026-10-10)."}
```

## 8. Shared Schemas, Types, and Enums

The following describes current Pydantic models/wire types in [schemas.py](../backend/app/schemas.py), with `InterpretRequest` and `TransitionRequest`/`ResolveRequest` declared in their route modules. `frontend/src/types.ts` is absent; F1 must mirror the actual shapes rather than the prompt's illustrative types.

| Model | Actual fields and types | Consumers / notes |
|---|---|---|
| `Employee` | `employee_id:string`, `team:string`, `role:string`, `manager_id:string|null` (default null), `clearance:"Internal"|"Confidential"` | F1 selector; clearance is server-derived. |
| `WorkItem` | `work_id,program_id,deliverable,owner_id,team,status,due_date,visibility: string`; status `Open|Closed`, visibility `Internal|Confidential` | Import/db model, not a direct endpoint response. |
| `Dependency` | `dependent_work_id:string`, `prerequisite_work_id:string`, `relationship:string` | F2 graph edges reverse this stored pair to draw prerequisite → dependent. |
| `Decision` | `decision_id,timestamp,program_id,root_work_id,decider_id,decision_type,decision_text:string`; status model literal `Draft|Approved`; visibility literal; `reverses_id:string|null` | Pydantic entity, not nested in `DecisionDetail`; DB statuses additionally include `Reversed`. |
| `DecisionSummary` | Required string IDs/text/status/visibility/timestamp plus `reverses_id:string|null`, `text:string|null` (generated from `decision_text`) | No `processed` field. Hidden values are masked in the server response. |
| `DecisionDetail` | Required top-level decision fields; optional/default `reverses_id`, `text`, lists `impacts`, `notifications`, `audit_events`, `recipients`, `excluded`, `review_items`, `note`, `reverses`, `reversed_by` | Flat object. It is **not** `{decision, impact, ...}`. `status`/visibility are strings at this response layer. |
| `ImpactItem` | `work_id:string`, `depth:int`, `kind:"root"|"direct"|"indirect"`, `via_work_id:string|null`, `path:string[]`, `owner_id:string`, `work_status:string`, `notify_owner:bool`, `reason:string` | F2 selected decision's impact source; use `reason`, `path`, depth and `notify_owner` as returned. |
| `ExcludedItem` | No named Pydantic model; `DecisionDetail.excluded` is `dict[str,Any][]`, currently entries `{work_id,reason}` | F2 unaffected items. Server filters by item clearance. |
| `Notification` | `notification_id,idempotency_key,decision_id,recipient_id:string`; `kind:"action"|"correction"`; `work_ids:string[]`; `redacted:bool`; `content:Record<string,unknown>`; `status:string`; `supersedes_id:string|null` | It does **not** expose DB `history`, `created_at`, or `updated_at`. |
| Notification content | Redacted variant: `redacted:true,items:ItemRef[],safe_context:string,message:string`; unredacted: `redacted:false,decision_type,decision_text,decider_id,work_ids,message` | `ItemRef` is `{work_id,deliverable,program_id,due_date:string}`. Other/null keys vary; inspect `redacted` first. |
| `AuditEvent` | `decision_id:string`, `event:string`, `actor:string`, `detail:Record<string,unknown>` | Wire schema has no `seq` or `ts` fields, despite prompt/DB storage expectations. |
| `Issue` | `code:string`, `message:string`, `severity:"blocking"|"warning"` (default warning), `details:object` | Not `ref`; import returns non-blocking issues and blocks invalid input. |
| `ImportReport` | `ok:boolean`, `counts:Record<string,int>`, `issues:Issue[]` | Import. |
| `OrgSummary` | Four integer totals; `teams:string[]`, `programs:string[]` | F1 Dashboard/Admin. |
| `DashboardCounts` | `decisions_total,decisions_approved,decisions_draft,actions_pending,actions_acknowledged,actions_in_progress,actions_completed,actions_withdrawn,review_required:int` | Does not contain per-status maps, redacted count, or drafts-held count. |
| `GraphNode` | `id,label,status,owner_id,team,visibility:string`; `impact_kind:string|null` | Hidden nodes are absent, not nullable placeholder nodes. |
| `GraphEdge` | `source,target:string`, `relationship:string` (default `requires`) | Source prerequisite; target dependent. |
| `ProgramGraph` | `program_id:string`, `nodes:GraphNode[]`, `edges:GraphEdge[]` | F2. |
| `InterpretResult` | `decision_type:string`; `program_id,root_work_id,deliverable,reverses_id,instruction:string|null`; `confidentiality_hint:"Internal"|"Confidential"|"Unknown"`; `missing:string[]`; `confidence:float` | Bare result. No wrapper `status/questions/source/interpretation`. |
| `ExplainResponse` | `decision_id,summary:string`, `affected_items_count,recipients_count:int`, `reasons:string[]` | F1 detail; B3 explanation. |
| `ReviewItem` | No Pydantic model; detail dict currently has `review_id,decision_id,notification_id,reason,state` | `notification_id` can be null; state `Open|Resolved`; only visible to authorized decider/manager. |
| Transition request | `to:string`, `note:string|null` (optional) | Route-local model. Service validates transition. |
| Resolve request | `action:string`, `note:string|null` (optional) | Route-local model; actions `withdraw|compensated`. |
| `BenchmarkResult` | `total_decisions:int`, `precision,recall,f1,redaction_accuracy:float`, `details:object` | Not the prompt's split/affected_work/recipients/failures structure. |
| `ErrorResponse` | `{error:{code:string,message:string,details:object}}` | `details` may include `allowed`, `questions`, `interpretation`, or validation errors. |

There is no `Recipient`, `Program`, `TransitionStatus`, `DecisionStatus`, or `ActionStatus` Pydantic enum model in the backend. UI may define TypeScript unions matching the live accepted values but must keep them synchronized with B2.

### Action state machine

| Current | Allowed user transition(s) |
|---|---|
| Pending | Acknowledged, Blocked |
| Acknowledged | InProgress, Blocked |
| InProgress | Completed, Blocked |
| Blocked | InProgress |
| Completed | None |
| Withdrawn | None (system/reversal status) |
| ReviewRequired | None through transition route; resolve route only |

Resolve maps `action:"withdraw"` to Withdrawn and `action:"compensated"` to Completed. Reversal reconciliation maps Pending to Withdrawn and Acknowledged/InProgress/Completed/Blocked to ReviewRequired. `DecisionDetail.status` may be Draft, Approved, Reversed (and future strings); `Decision` input schema itself only enumerates Draft/Approved.

Transitioning an action to Blocked creates an open review-queue row while leaving its status Blocked. The recipient can move Blocked → InProgress; this automatically resolves that open review row. `resolve` is a separate operation for a notification whose status is ReviewRequired.

## 9. F1 Integration Guide

### Responsibilities and shared foundations

F1 supplies shell/navigation (`/`, `/decisions`, `/decisions/:id`, `/impact/:decisionId`, `/actions`, `/audit`, `/admin`), common components, one API client, and `useCurrentUser()`. F1 owns the dashboard, decision flow, audit, and admin experience. F2 imports those shared pieces. There is no frontend source in the current checkout; these are role assignments, not claims of existing components.

Recommended TypeScript API client signatures using actual backend types:

```ts
type Split = "dev" | "holdout" | "all";
interface ApiClient {
  getEmployees(): Promise<Employee[]>;
  getOrgSummary(): Promise<OrgSummary>;
  getDashboard(): Promise<DashboardCounts>;
  importWorkbook(file?: File): Promise<ImportReport>;
  replay(split?: Split): Promise<{ processed: number; held_drafts: number }>;
  reset(): Promise<{ ok: boolean }>;
  interpret(req: { text: string; visibility?: Visibility | null }): Promise<InterpretResult>;
  createDecision(req: CreateDecisionRequest): Promise<DecisionDetail>;
  listDecisions(q?: { status?: string; program_id?: string }): Promise<DecisionSummary[]>;
  getDecision(id: string): Promise<DecisionDetail>;
  previewDecision(id: string): Promise<DecisionDetail>;
  approveDecision(id: string): Promise<DecisionDetail>;
  processDecision(id: string): Promise<DecisionDetail>;
  reverseDecision(id: string, text?: string): Promise<DecisionDetail>;
  explainDecision(id: string): Promise<ExplainResponse>;
  getProgramGraph(programId: string): Promise<ProgramGraph>;
  listNotifications(q?: { mine?: boolean; decision_id?: string; status?: string }): Promise<Notification[]>;
  transition(id: string, req: TransitionRequest): Promise<Notification>;
  resolveReview(id: string, req: ResolveRequest): Promise<Notification>;
  getAudit(q?: { decision_id?: string; limit?: number }): Promise<AuditEvent[]>;
  runBenchmark(split?: Split): Promise<BenchmarkResult>;
}
declare const api: ApiClient;
```

These signatures use response model shapes; choose a `File`-optional overload for import because the real endpoint accepts an optional multipart workbook. The role prompt's bare `api.importWorkbook()` remains valid when using the bundled workbook. Every protected request, including interpret/explain, must carry `X-User`.

Implement one `ApiError` that reads `status`, `error.code`, `error.message`, and `error.details`. Error handlers should account for 401/403/404/409/422/501. Do not expect `invalid_transition`; use code `conflict`, with `details.allowed` if supplied.

Mock selection in F1's client (`VITE_USE_MOCKS=1`) is separate from backend `MOCK_API=1`. The frontend mock client should normalize fixture variants to its live TypeScript types only through an explicit adapter. The mock server returns raw fixtures. Given fixture/schema drift, test mock and live mode separately.

### Decision intake and lifecycle UI

1. `api.interpret({text,visibility})` returns a direct `InterpretResult`. If `missing` is nonempty, show the resolved values and ask for missing program/root/type. It does not return `questions`; the error from create uses `details.questions`.
2. Submit `CreateDecisionRequest` to `api.createDecision`. The decision is always Draft; no impact or notifications are generated. Display `note` and zero notices.
3. `api.previewDecision(id)` gives computed/stored impact and recipients but no notifications, and must be labelled “Preview only; nothing was sent.”
4. `api.approveDecision(id)` is enforced by backend decider/manager policy. On success update detail and show returned impact, recipients, review items, and links to F2. The UI button is UX only; API authorization remains authoritative.
5. `api.processDecision(id)` is for approved workbook decisions not yet processed. Repeats are safe.
6. `api.reverseDecision(id,text?)` creates and processes the reversal. Confirm first; show resulting detail and link via `reverses`/`reversed_by`. Reversing a decision with acted-on notices can open ReviewRequired items.
7. `api.explainDecision(id)` returns an explanation based on viewer-filtered detail.

### Dashboard, Audit, Admin

- Dashboard uses `getDashboard()` plus `listDecisions()` for recent decisions. Do not expect redacted counts or `drafts_held` in the dashboard response; compute only visible UI summaries from available data or omit those cards.
- Audit uses `getAudit({decision_id,limit})`. Actual `AuditEvent` has no sequence/timestamp fields, so a chronological timeline cannot be faithfully rendered from current API response; fixture entries are also just decision/event/actor/detail. Ask B2 to add agreed fields before displaying timestamps/sequence numbers.
- Admin uses import, replay, reset, and dev benchmark methods; guard destructive operations with confirmation. Do not run holdout in ordinary demos. `POST /api/decisions/{id}/revise` is not an available frontend action (501).

## 10. F2 Integration Guide

### Impact Explorer (`/impact/:decisionId`)

Fetch `getDecision(id)` and `getProgramGraph(detail.program_id)` (note the actual detail is flat, `detail.program_id`, not `detail.decision.program_id`). Use `detail.impacts` for the selected decision's actual root/direct/indirect classification, depth, path, reason, `work_status`, and `notify_owner`. Use `detail.excluded` for non-impacted items when present. Overlay selected decision impacts onto graph nodes; graph `impact_kind` summarizes persisted impact-kind data across decisions and is not scoped to the currently selected decision.

Graph structure: node fields are `id,label,status,owner_id,team,visibility,impact_kind`; edge fields are `source,target,relationship`. The API reverses stored dependency columns into **prerequisite → dependent** direction. In the source dataset, W080 impact traverses W080 → W074 → W075 and W076; W076 is closed and `notify_owner:false`.

The F2 prompt proposes 10 nodes with restricted placeholders, `restricted:true`, and null fields. The live graph omits hidden nodes and every incident edge; it has no `restricted` flag and no due date. Never recreate hidden nodes from a fixture or the workbook. If graph returns no nodes, render “No visible work items”; differentiate a 404 unknown program from a valid graph filtered to empty. Use detail's own filtered impacts, and do not expose paths with hidden hops (server shortens/filters restricted paths).

F2 states: Draft banner from `detail.note`; loading/error states; empty impact state; no-recipient state; closed item styling based on `work_status` and `notify_owner`; Reversed/reversal links using `reverses` and `reversed_by`; excluded items only as returned. An “unaffected” total cannot be inferred where excluded items are hidden.

### Action Centre (`/actions`)

Call `listNotifications({mine:true})` whenever the shared current user changes. Render one card per returned notification, status/kind, related decision, `work_ids`, content message, and redaction flag. Actual Notification omits timestamps/history. The redacted payload's safe list is `content.items` (each item ref has a due date), not `content.your_items`. Unredacted `content.work_ids` is separate from the Notification's top-level `work_ids`. Do not show `decision_text` for redacted content; hide source details if keys are missing.

Offer actions only for valid transitions from the state table. Use `transition(id,{to,note})`; on 409/403 refresh server state and show an error. Do not assume the endpoint accepts contract error code `invalid_transition`; actual code is `conflict`.

Withdrawn corrections/history: corrections have `kind:"correction"` and `supersedes_id`; show a link to the original notice if available, and use `decision_id`/`reverses` to explain the reversal. No `history`, timestamps, or reversed target is present on Notification; fetch related `DecisionDetail` as needed, respecting visibility. ReviewRequired is read-only for recipient transitions; authorized decider/manager gets `resolveReview(id,{action:"withdraw"|"compensated",note})`. There is no separate review-list route; `DecisionDetail.review_items` is the read surface. The resolve response is a Notification.

The role prompt expects per-recipient progress tables from `listNotifications({decision_id})`. Actual `mine` defaults true, but a decider/manager can set `mine=false` and receives only notices allowed by visibility. Do not assume `mine=false` means unrestricted access.

## 11. End-to-End Application Workflows

| Workflow | UI / request sequence | Expected behavior |
|---|---|---|
| Startup | F1 shell → `GET /api/health` → `GET /api/employees` | Show service status, populate view-as selector. Protected calls await a selected user. |
| Current user | `useCurrentUser.setUserId(id)` → shared API client adds `X-User` | Refetch/clear user-scoped queries on switch. |
| Dashboard | `getDashboard()` + `listDecisions()` | Use actual flat counts; do not expect redacted/drafts-held counts. |
| Workbook import | Admin confirms → multipart `POST /api/import` | Display counts/issues; import clears derived state. |
| Replay | Admin confirms → `POST /api/replay {split}` | Display processed/draft counts; use `dev` in ordinary development. |
| Natural-language interpretation | Decision form → `POST /api/decisions/interpret` | Show bare result and `missing`; no persistence. |
| Clarification | Populate explicit request fields → `POST /api/decisions` | If still unresolved, show 422 `details.questions`/interpretation; otherwise returns Draft. |
| Create Draft | Decision form → `POST /api/decisions` | Show `note`, zero impacts/notices; no action occurs before approval. |
| Preview | Detail → `GET /api/decisions/{id}/preview` | Render impact/recipients as what-if, no notification dispatch. |
| Approval | Authorized user → `POST /api/decisions/{id}/approve` | Server authorizes and runs B1 pipeline transactionally. Refresh detail/dashboard/notices. |
| Process workbook row | Admin/detail → `POST /api/decisions/{id}/process` | Process only Approved unprocessed rows. |
| Impact Explorer | F2 → detail + graph calls | Overlay current decision impact on visible graph; show edge arrows prerequisite → dependent. |
| Action list | F2 → `GET /api/notifications?mine=true` | Only viewer's notices, including safe redacted copy. |
| Acknowledge/update | Recipient transition → `POST .../{id}/transition` | Apply legal status; refresh on conflict. Blocked can create review item. |
| Resolve review | F2 manager view → `GET /api/decisions/{id}` review items → `POST .../{notification_id}/resolve` | Resolve with `action` withdraw/compensated; no separate review endpoint. |
| Reverse | F1 confirm → `POST /api/decisions/{id}/reverse` | Stored scope reused; statuses reconciled; correction notices returned in viewer-permitted detail. |
| Audit | F1 → `GET /api/audit?decision_id=&limit=` | Render event/detail; no sequence or timestamp in current schema. |
| Explanation | F1 → `POST /api/decisions/{id}/explain` | Use returned `summary`, counts, reasons; server already filtered input. |
| Dev benchmark | Admin → `POST /api/benchmark/run {"split":"dev"}` | Display actual `BenchmarkResult`; never trigger holdout without explicit final-run authorization. |

```mermaid
sequenceDiagram
  participant UI as F1 Decision UI
  participant API as FastAPI
  participant B3 as B3 interpreter
  participant B2 as B2 service/DB
  participant B1 as B1 core
  UI->>API: POST /decisions/interpret + X-User
  API->>B3: interpret text
  B3-->>UI: bare InterpretResult
  UI->>API: POST /decisions + structured overrides
  API->>B2: validate and persist Draft + audit
  B2-->>UI: flat DecisionDetail, no impact/notices
  UI->>API: POST /decisions/{id}/approve
  API->>B2: authorize + transaction
  B2->>B1: impact / recipients / content
  B2-->>UI: filtered DecisionDetail + persisted notices
```

```mermaid
sequenceDiagram
  participant F2 as F2 Action Centre
  participant API as FastAPI
  participant B2 as B2 visibility/actions
  F2->>API: GET /notifications?mine=true + X-User
  API->>B2: filter recipient and visibility
  B2-->>F2: Notification[] with safe content
  F2->>API: POST /notifications/{id}/transition {to,note}
  API->>B2: authorize recipient + validate transition
  B2-->>F2: updated Notification or 403/409 error envelope
```

## 12. Business Rules and Frontend Responsibilities

- Draft means no impact or notification side effects; preview is read-only.
- Approved decisions run backend impact, recipient, redaction, notification, and audit logic.
- Impact traversal is prerequisite → dependent and cycle-safe. Root appears in scope.
- Recipient eligibility is determined from owners and backend policy. Do not derive recipients from all graph nodes.
- Closed work remains traversable and may appear in impact, but by default its owner is not independently notified (`notify_owner:false`).
- Visibility/redaction is server-enforced. Never use frontend hiding as the security boundary.
- Reprocessing/approval is idempotent; the frontend may refresh but must not synthesize notices.
- Reversal uses stored original impact/notification scope, changes statuses as specified, preserves history in the DB, and creates corrections.
- B3/LLM does not decide approval, graph traversal, recipients, or lifecycle transitions.
- Backend-calculated values: impacts, depth/path/reason, recipient IDs, redaction, notification scope/status, review queue, dashboard counts, graph filtering, audit detail. Frontend values: presentation, local form validation, display groupings/counts over returned visible fields. Never persist frontend-derived business conclusions as truth.

## 13. Error Handling and Edge Cases

| HTTP/code | Meaning / frontend response |
|---|---|
| 401 `unauthenticated` | Missing/unknown user; clear viewer-scoped cache, select valid employee. |
| 403 `forbidden` | User cannot perform operation; retain server state and explain permission. |
| 404 `not_found` | Unknown decision/notification/program; show unavailable state. |
| 409 `conflict` | Wrong decision state or illegal action transition; read `details.allowed` when present, refetch. |
| 422 `needs_clarification` | Creation lacks enough structured data; show `details.questions` and returned interpretation. Interpret endpoint itself returns `missing`. |
| 422 `validation_error` | Invalid workbook/reference/request; show safe field-level message/details. |
| 400 `bad_request` | Invalid split or resolve action. |
| 501 `not_implemented` | Revision is intentionally unavailable; do not retry as supported action. |
| 500 `internal_error` | Generic unexpected failure; show retry/help without exposing internals. |

Other edge cases: Draft preview may show hypothetical recipients but never creates notices; an empty graph can be legitimate after visibility filtering; absent review items means no review panel; current statuses and decisions can change between list fetch and action; timestamps may be workbook strings without timezone (for example `2026-09-22 11:00:00`), so avoid assuming JavaScript `Date` parses every form consistently.

## 14. API Integration Matrix

| Frontend feature | Owner | API client method | HTTP endpoint | Request data | Response data | Current backend support |
|---|---|---|---|---|---|---|
| Health banner | F1 | optional `getHealth()` | `GET /api/health` | none | `{ok:boolean}` | Supported; client method not in role prompt. |
| View-as picker | F1 | `getEmployees()` | `GET /api/employees` | none | `Employee[]` | Supported, public. |
| Organization summary | F1 | `getOrgSummary()` | `GET /api/org/summary` | none | `OrgSummary` | Supported. |
| Dashboard | F1 | `getDashboard()` + `listDecisions()` | `GET /api/dashboard`, `GET /api/decisions` | optional status/program filter | `DashboardCounts`, `DecisionSummary[]` | Supported; prompt's extra dashboard fields absent. |
| Import | F1 | `importWorkbook(file?)` | `POST /api/import` | optional multipart file | ImportReport | Supported. |
| Replay/reset | F1 | `replay(split)`, `reset()` | `POST /api/replay`, `/api/reset` | split / none | counts / `{ok}` | Supported. |
| Interpret | F1 | `interpret(req)` | `POST /api/decisions/interpret` | text, optional visibility | bare `InterpretResult` | Supported; prompt wrapper differs. |
| Create Draft | F1 | `createDecision(req)` | `POST /api/decisions` | `CreateDecisionRequest` | flat `DecisionDetail` | Supported; Draft only. |
| Decision list/detail | F1 | `listDecisions(q)`, `getDecision(id)` | `GET /api/decisions`, `GET /api/decisions/{id}` | query/path | `DecisionSummary[]`, `DecisionDetail` | Supported; actual fields differ from prompt types. |
| Preview/approve/process/reverse | F1 | methods of same names | corresponding decision routes | path; reverse optional text | `DecisionDetail` | Supported. |
| Revision | F1 | none defined | `POST /api/decisions/{id}/revise` | optional text/root/program | 501 | Unavailable. |
| Explanation | F1 | `explainDecision(id)` | `POST /api/decisions/{id}/explain` | path only | `ExplainResponse` | Supported offline; filtered source. |
| Impact Explorer graph | F2 | `getDecision(id)`, `getProgramGraph(programId)` | GET decision + graph routes | IDs | `DecisionDetail`, `ProgramGraph` | Supported; restricted node placeholders not implemented. |
| Action Centre list | F2 | `listNotifications(q)` | `GET /api/notifications` | mine/decision/status | `Notification[]` | Supported; no history/timestamps in response. |
| Action transition | F2 | `transition(id,req)` | `POST /api/notifications/{id}/transition` | `to`, optional note | `Notification` | Supported; actual error code is `conflict`. |
| Review resolution | F2 | `resolveReview(id,req)` | `POST /api/notifications/{id}/resolve` | `action`, optional note | `Notification` | Supported; property is `action`, not `resolution`. |
| Audit history | F1 | `getAudit(q)` | `GET /api/audit` | decision_id/limit | `AuditEvent[]` | Supported, but no seq/timestamp fields. |
| Benchmark | F1 | `runBenchmark(split)` | `POST /api/benchmark/run` | split (default dev) | `BenchmarkResult` | Supported; result shape differs from prompt TypeScript. |

## 15. Known API Gaps and Compatibility Issues

| Prompt/contract expectation | Actual implementation | Frontend action | Backend change? / owner |
|---|---|---|---|
| `DecisionDetail` contains nested `decision`, singular `impact`, and other lists | Flat top-level decision fields, `impacts` plural | Use actual flat fields or coordinate an adapter; do not change contract silently | If changing wire shape: B2 + F1 approval, update schema/contract/fixtures. |
| Interpretation returns `{status, interpretation, questions}` and `source` | Bare Pydantic `InterpretResult`; `missing` and confidence; creation error carries questions in details | Render bare result and handle create 422 details | Backend/contract change only if B2 + F1 approve. |
| Graph sends restricted placeholder node with `restricted:true`, null metadata, and keeps edges | Hidden nodes and incident edges are removed; no restricted field or due date | Render only returned nodes; lock/absence state cannot identify hidden node count | Contract change requires B2+F1; no frontend reconstruction. |
| Notification has history and created/updated timestamps | DB stores them, but `Notification` response schema omits them | Do not expect timeline timestamps/history; request schema change if needed | B2 schema/contract, F1 co-approval. |
| Notification content uses fixed `your_items`/nullable fields | Redacted uses `items/safe_context/message`; normal uses `work_ids` plus decision fields | Branch on `content.redacted`; normalize in shared F1 client if agreed | F1 adapter can normalize without changing server; contract update needs B2. |
| Resolve body `{resolution:...}` | Actual `{action:"withdraw"|"compensated",note?}` | Use `action` | F1 client/types align to backend; coordinate contract drift. |
| Transition errors use `invalid_transition` | Actual HTTP 409 code `conflict`, allowed list in details | Handle conflict and refresh | Backend change only via coordinated contract revision. |
| Dashboard contains status maps, redacted count and drafts held | Actual flat counts include review_required, no redacted/drafts-held fields | Use returned totals; omit or derive safe display-only figures from other endpoints | B2 schema/API change if required. |
| Audit carries seq, ts, nullable actor/decision IDs | Actual `AuditEvent` only decision_id/event/actor/detail (string types) | No timestamp timeline until agreed fields exist | B2 schema + route + contract/fixture update. |
| `Issue.ref`, import error `import_blocked` | Actual Issue has details object; blocking import returns `validation_error` | Consume actual `Issue` and error envelope | B2+F1 coordinated change if old contract required. |
| Benchmark response includes split, affected_work, recipients, failures | Actual `BenchmarkResult` has total_decisions, metrics, details | Render actual response | B2/B3/F1 coordination for contract change. |
| Revision returns DecisionDetail (contract says 200) | Route is stubbed and returns 501 | Hide/disable feature and label unavailable | B2 owns implementation and agreed semantics; B1 planner alone is insufficient. |
| README advertises multiple LLM providers | Current adapter supports Gemini only | Do not expose provider selector for OpenAI/Anthropic | B3 owns future provider work. |
| `frontend/src/types.ts` mirrors Pydantic | File absent | F1 must create types from actual schemas and coordinate any drift | F1 owner; never copy stale prompt shapes blindly. |

## 16. Latest Backend Integration Status and Acceptance Results

Latest [acceptance report](BACKEND_INTEGRATION_ACCEPTANCE.md): **PARTIAL overall**. Latest recorded test run is 216 passed, 2 skipped; coverage 92%; dev benchmark 48 decisions, precision/recall/F1/redaction/action-status all 1.0, zero failures. The two skipped tests at `backend/tests/test_api_review.py:200` and `:239` say “No review items in DB”; those review flows are therefore not verified by those two tests, though other review behaviors have coverage.

API-level smoke imported 30 employees, 120 work items, 132 dependencies, 60 decisions, 5 rules, with no issues. Replay processed 54 and held 6 drafts. SQLite counts after replay: 251 impact rows, 221 notifications (202 actions + 19 corrections), 389 audits; `PRAGMA foreign_key_check` returned no violations. `git diff --check` passed in acceptance. The full API was exercised via in-process TestClient; socket-bound Uvicorn was not tested due execution environment limitations.

| Check | Status | Result |
|---|---|---|
| Unit/integration tests | PASS with skipped cases | 216 passed; 2 skipped; 0 failed. |
| Coverage | PASS | 92%. |
| Development benchmark | PASS | 48; all reported metrics 1.0. |
| Import/replay smoke | PASS | Expected counts; 54 processed, 6 held drafts. |
| Audit target | KNOWN DISCREPANCY | Target 335; actual B1/database 389; +54 approval events. Unresolved; not forced. |
| Revision | NOT IMPLEMENTED | HTTP 501. |
| DB foreign keys | PARTIAL | Application checks exist; no SQL FK declarations. |
| Live Gemini | NOT TESTED | Mocked/offline paths tested; no real key/call. |
| Socket-bound Uvicorn | NOT TESTED | In-process FastAPI TestClient used. |
| Holdout benchmark | NOT RUN | Intentionally excluded. |
| Review test cases | SKIPPED | Two fixtures had no review items. |

## 17. Known Limitations and Unverified Features

1. Audit expected metric disagreement (335 vs 389; 54 approval events) remains unresolved.
2. Revision remains 501.
3. There are no declared DB-level foreign keys, even though SQLite `foreign_keys=ON` and application integrity checks are used.
4. Live Gemini behavior and an actual listening Uvicorn server remain untested. API in-process tests passed.
5. Two review-flow tests are skipped due absent seeded review items.
6. Frontend source/types/build are absent, so no F1/F2 compilation or browser integration is verified.
7. Holdout benchmark was not run, intentionally.
8. Contract fixtures include fields/shape expectations not matching live schemas; the task requires coordinating these before treating the frozen frontend typings as authoritative.
9. B3 benchmark predictions currently use `app.engine.RippleEngine`; API goldens compare to `app.core.engine.RippleEngine`. Both paths passed current checks, but these independent implementations are a maintenance seam.

## 18. Frontend Integration Checklist

- [ ] F1 adds live types matching `backend/app/schemas.py` and route-local request models.
- [ ] F1 documents and tests 401/403/404/409/422/501 `ApiError` parsing.
- [ ] API client sends `X-User` for every protected request and refreshes caches on user change.
- [ ] F1 confirms with B2 which contract mismatches need adapter-only handling versus a coordinated contract PR.
- [ ] F2 uses F1's client/state/common components and does not duplicate networking.
- [ ] F2 uses current detail impacts for selected decision and overlays them on graph nodes.
- [ ] F2 treats graph absence as filtered data and never restores hidden nodes/edges.
- [ ] F2 branches on `content.redacted` and never reads or reconstructs restricted decision details.
- [ ] F2 supports only actual transitions and sends resolve `action`, not `resolution`.
- [ ] F1 hides/marks revision unavailable, and does not expect audit timestamps/dashboard fields absent from response.
- [ ] Mock and live mode each tested against their actual shapes; fixture drift normalized intentionally.
- [ ] `npm run build` and browser smoke are run when frontend files are present.

## 19. Recommended Integration Sequence

1. F1 implements API types/client and current-user state using actual backend shapes; writes response/error tests using fixtures plus live TestClient examples.
2. F1 builds layout, navigation, loading/empty/error primitives, and publishes interfaces to F2.
3. F1 wires employee selector and dashboard, then decision interpretation/create/preview/approve/reverse.
4. F2 builds Impact Explorer using detail + graph, respecting omitted restricted nodes.
5. F2 builds recipient-only Action Centre and legal status transitions; then authorized review resolution.
6. F1 adds audit/admin/benchmark with unavailable items clearly marked.
7. F1/F2 jointly run the P008 flow using E030/E012 user switching; verify cache isolation and redacted payload rendering.
8. Send unresolved response-shape issues to B2/F1 for a coordinated contract decision. Do not patch backend from frontend work.
9. Run frontend build and end-to-end checks; do not run holdout benchmark without explicit final-run approval.

## 20. Troubleshooting

| Symptom | Likely cause / action |
|---|---|
| Browser CORS error | Origin must be exactly `http://localhost:5173`; backend currently has a fixed allowlist. |
| 401 after user switch | Unknown employee ID or header omitted; clear cached user-scoped data and verify `X-User`. |
| Mock works but live fails type checks | Fixture/API schema drift; compare response to current Pydantic model and normalize deliberately. |
| Empty impact graph | Program may be unknown (404), hidden nodes may be filtered, or no impacts for detail; check raw response without trying to reconstruct hidden data. |
| Approve returns 403/409 | Viewer is not decider/manager, or decision is no longer a Draft; refresh state. |
| Transition returns 409 | Current status changed or transition is illegal; use `details.allowed`, refetch. |
| `needs_clarification` on create | Required program/root/type was not resolved; include allowed structured overrides. |
| Revision returns 501 | Known unimplemented path. |
| Benchmark endpoint returns 501 | Runner import/implementation unavailable in that environment; inspect safe error and local dependencies. |
| LLM has no effect | `LLM_ENABLED` must be exactly `1`; Gemini only; key/optional SDK/network needed. Deterministic offline behavior is expected. |
| Local data unexpectedly reset | Import replaces workbook data and derived state; use disposable `DB_PATH`. |

## 21. Reference Files and Source of Truth

Inspected sources:

- Current backend implementation: `backend/app/main.py`, `schemas.py`, `db.py`, `repo.py`, all `core/`, `engine.py`, `services/`, `api/`, `interpret/`, `llm/`, `benchmark/`, `split.py`, and backend tests.
- Registered route inventory: FastAPI OpenAPI generated from the current app (23 methods/paths).
- Contract and examples: `contracts/API_CONTRACT.md`, all 23 JSON files in `contracts/fixtures/`.
- Latest integration docs: `docs/BACKEND_INTEGRATION_ACCEPTANCE.md`, `docs/BACKEND_REFERENCE.md`, `docs/B1_INTEGRATION_GUIDE.md`, `docs/B1_B2_BACKEND_INTEGRATION.md`, `docs/B3_BACKEND_INTEGRATION.md`, `docs/BACKEND_RUN_GUIDE.md`, `README.md`.
- F1/F2 role briefs: supplied Downloads `PROMPT_F1.md` and `PROMPT_F2.md`; these files are not in the repository.

Priority when sources differ: live route and response model → Pydantic schema → contract/fixtures → integration docs → original role prompt. The contract and prompts remain useful for ownership and UX intent, but stale shape details listed above are not live API behavior. The older B1 API reference and root README contain historical implementation claims; use the acceptance report for current backend verification.

**Could not verify:** no checked-in frontend source, `types.ts`, Vite config, frontend package manifest, or frontend build exists in this checkout. Consequently frontend environment variable usage, mock-client normalization, and F1/F2 implementation status are not verified. No application code, frontend code, contract, data, or environment files were modified for this guide.
