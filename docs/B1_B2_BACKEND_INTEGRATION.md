# B1–B2 Backend Integration

Date: 2026-11-28
Branch: `integration/backend-b1-b2-b3`

## Integration boundary

B1 remains the deterministic rules owner in `backend/app/core/`. B2 retains the database schema, SQLite repository, services, visibility boundary, and FastAPI routes. The current public Pydantic models and `contracts/API_CONTRACT.md` were not changed. The B1–B2 implementation step did not change B3 or frontend files; later B3 work is documented separately below.

The recovered B1 mapping-based organization is `app.core.Org` (`app.core.b1_ingest.Org`). The existing `app.core.ingest.Org` remains intact for legacy backend and B3 callers. `services/core_adapter.py` maps the DB-backed representation into B1's `employees`, `work`, and prerequisite-to-dependent `succ` maps. This is data adaptation only; it contains no traversal, eligibility, redaction, or lifecycle rules. B3 integration was completed as a later task and is documented in `docs/B3_BACKEND_INTEGRATION.md`.

## Call flows

### Import

`POST /api/import` → `services.importer.import_workbook` → `app.core.Org.load(path_or_bytes)` → `validate_org` → blocking issue conversion with `issue_to_api` → B2 repository row mapping → atomic replacement of base and derived rows → repository referential-integrity check → cache invalidation.

B2 does not parse Excel. The existing workbook is unchanged. Imported decision rows keep their source status in both `status` and `imported_status`, and are stored with `processed=0`. `Rules` is read as an optional B1 workbook sheet so the existing import response still reports its fixture count; there is no Rules persistence table.

Blocking validation happens before opening the write transaction and returns the contract's `validation_error` code, so a rejected upload leaves the existing database untouched. Successful replacement and derived-state reset occur in one transaction.

### Approved decision processing

`approve_decision` / `process_decision` and `admin.replay` own authorization and transaction boundaries. Within that transaction, `services.pipeline.run_impact_pipeline`:

1. Calls B1 `approval_gate`.
2. Reads the DB-backed B1 Org through `orgcache.get_core_org`.
3. Calls B1 `discover_impact` and `excluded_items`.
4. Persists the returned impact and excluded snapshots through `repo.save_impact`.
5. Calls B1 `select_recipients` and `build_content`.
6. Maps B1 content into the existing `Notification.content` dictionary at the B2 boundary.
7. Calls `messaging.finalize_message` only after B1 has filtered the safe content; optional polishing therefore receives B1's redacted payload.
8. Uses B1's `notification_id(decision_id, recipient_id, kind)` SHA-256 value as the unique idempotency key. The DB's existing sequential notification primary key remains unchanged.
9. Appends audits and marks the decision processed.

SQLite `BEGIN IMMEDIATE` serializes concurrent approval writes. The unique idempotency key remains the final duplicate guard. A failed transaction now rolls back, including a commit error; commit failures are no longer swallowed.

### Reversal

`services.reversal.apply_reversal` loads stored impact and action notifications, maps their statuses into B1 `NotifLite`, and calls B1 `plan_reversal`. It never calls impact discovery for the original decision. The service applies the plan's status changes, history/action-log writes, review rows, and correction notifications in the caller's transaction. Correction recipients and work scopes come from the stored original notifications and B1 plan. Content is generated through B1 `build_content` using the reversal decision's visibility; B2 stores the existing notification envelope and idempotency key.

A reversal-of-reversal or otherwise invalid target receives a review item and no action/correction changes, following B1's `review_reason` result. Retrying a processed reversal is a no-op.

### Action lifecycle

`services.actions.can_transition` delegates to B1 `can_transition`; B2 retains the authorization check, action log, audit write, and review queue writes. All changes occur under one B2 transaction. Recipient-only transition authorization remains in the service. Review resolution requires both the existing decider/manager relationship and clearance for the decision.

### Restricted reads

`services.visibility` is the single API restriction boundary and delegates clearance comparisons to B1 `can_view` (unknown clearance or visibility fails closed). It sanitizes decision summaries/details, impact paths, excluded work, notification recipients/content, audit details, and program graphs. Hidden graph nodes and incident edges are omitted so their IDs, owners, statuses, and relationships are not returned. Decider/manager visibility still requires sufficient clearance.

Decision detail and notification list/transition responses sanitize per-item visibility as well as decision visibility. B3's explanation endpoint receives the already restricted `DecisionDetail` from B2.

## Persistence and contract mapping

- B1 `ImpactItem` is the current shared schema type and is persisted directly through repository helpers.
- B1 `CoreIssue.ref` maps to `app.schemas.Issue.details["ref"]` with `issue_to_api`.
- B1 `ExcludedItem` maps to the existing `DecisionDetail.excluded` list of dictionaries.
- B1 `NotificationContent` maps to the current free-form `Notification.content` dictionary. No top-level notification fields changed.
- B1 `ReversalPlan` and `RevisionPlan` are consumed inside B2 services; they are not returned as new API model types.
- The SQLite DDL has no declared foreign-key clauses. B1 validates uploaded references, and `repo.assert_referential_integrity` checks persisted organization/impact/notification/action/review references after import. `PRAGMA foreign_key_check` is also run. Database-level foreign-key enforcement remains a schema limitation.
- The audit table's append-only triggers remain in place. Reset/reimport drops and recreates the audit table within the same transaction; schema statement execution no longer causes `executescript` to commit implicitly.

## Revision remains at 501

B1's actual `plan_revision(old_impact, new_impact)` produces four lists of recipient IDs: `keep`, `update`, `withdraw`, and `add`. The current API returns `DecisionDetail`; that model has no `revises_id` or `revision_plan` fields, and the current contract fixtures do not define a revision response. The update bucket also does not itself specify a persisted notification item-delta operation. `services.revision.revise_decision` therefore continues to return the existing 501 response; no speculative revision semantics were introduced.

If the team approves an additive contract update, the smallest response proposal is:

```json
{
  "revises_id": "D001",
  "revision_plan": {
    "keep": ["E001"],
    "update": ["E002"],
    "withdraw": ["E003"],
    "add": ["E004"]
  }
}
```

This requires adding optional `revises_id` and `revision_plan` fields to `DecisionDetail`, defining how `UPDATE` changes stored work IDs/notifications, adding a revised-decision fixture, replacing the current revise-route fixture mapping, and updating API contract tests plus `contracts/API_CONTRACT.md` (and `contracts/schemas.json` if that file is supplied). None of those contract changes were made.

## Verification record

- All 23 existing contract fixture JSON files parse successfully. `contracts/schemas.json` is not present in this checkout.
- SQLite smoke verification passed for schema initialization, transaction rollback, append-only audit enforcement, and transactional derived reset.
- AST syntax check passed for 89 backend Python files. `git diff --check` passed.
- `python3 -m pytest -q` from `backend/` could not run: the active Python 3.14 environment reports `No module named pytest`. The focused B1/B2/API test command failed for the same reason. Other required packages (`pandas`, `pydantic`, `fastapi`, `httpx`, `openpyxl`, `google.genai`, `networkx`) are also missing here.
- The workbook replay and database-versus-B1 comparison were not run. The task's expected audit count is 335, while the earlier pre-flight audit recorded a conflicting prior B1 count of 389; neither is verified in this environment. All other supplied replay metrics are likewise unverified.
- Coverage was not run (`pytest` and `pytest-cov` are unavailable).

## Remaining integration work

> This list records the state at the end of the earlier B1–B2 task. Later B3
> and final acceptance updates are summarized at the end of this document and
> in [`BACKEND_INTEGRATION_ACCEPTANCE.md`](BACKEND_INTEGRATION_ACCEPTANCE.md).

1. Install the declared Python dependencies in the intended backend environment and run focused B1, B2 service, API, concurrency, leakage, and full golden tests.
2. Resolve the audit metric definition against the B1 engine's actual output and the stated 335 expectation.
3. Decide whether to approve the additive revision response proposal; until then, revise stays 501.
4. Add actual SQLite foreign-key constraints/migrations if DB-level rather than application-level enforcement is required. The current contract-preserving implementation validates references at import and checks stored references after import.
5. Confirm B3's benchmark call path separately. Its current source imports `app.engine`; B3 files were intentionally left unchanged.

## Task 5 acceptance update

Task 4 later integrated and hardened the B3 interpreter, optional provider,
message polisher, explanation and AI router. Task 5 added NetworkX to the
runtime requirements, optional LLM and coverage manifests, and aligned
`.env.example`. Current verification is complete for the offline suite: 216
passed, 2 skipped; coverage is 92%; the dev benchmark scores 1.0 across all
metrics. API workbook import/replay loaded the expected entity counts. The
remaining audit count discrepancy (389 actual vs 335 stated) and revision 501
limitation are documented in [`BACKEND_INTEGRATION_ACCEPTANCE.md`](BACKEND_INTEGRATION_ACCEPTANCE.md),
which supersedes earlier unverified test statements in this historical report.
