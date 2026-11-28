# B1 Integration Checklist

Use this checklist when the teammate code is available. B1 has not been
integrated with B2/B3/F1/F2 in this checkout.

## Environment and imports

- [ ] Agree on Python version (B1 source is Python 3.10+; project spec says 3.11).
- [ ] Restore B2-owned `backend/app/schemas.py` and confirm Pydantic v2 field types.
- [ ] Establish one shared dependency manifest; this checkout has none.
- [ ] Install pandas and the supported XLSX reader, plus pytest and pytest-cov.
- [ ] Ensure backend execution puts `backend/` on Python import path.
- [ ] Keep B1 imports to `app.core` and `app.engine`; no HTTP endpoints exist here.

## Data and contract compatibility

- [ ] Confirm source sheet/header mapping against `core/columns.py`.
- [ ] Preserve canonical IDs consistently across workbook, DB, and API.
- [ ] Map decision `decision_id`, `timestamp`, `program_id`, `root_work_id`,
      `decider_id`, `decision_type`, `status`, `visibility`, `reverses_id`, and
      `decision_text` to B1 dictionaries.
- [ ] Preserve supported statuses, decision types, visibility, and clearance values.
- [ ] Serialize B1 `ImpactItem`, `ExcludedItem`, `Issue`, and
      `NotificationContent` using the frozen schema, without changing shapes.
- [ ] Preserve impact `path`, `depth`, `via_work_id`, `notify_owner`, and reason.
- [ ] Preserve `Notification` IDs, `work_ids`, content/redaction, status,
      `history`, timestamps, and correction `supersedes_id`.
- [ ] Keep viewer-specific filtering in the API layer before returning data.

## Ownership boundaries

- [ ] B2 owns persistence, transaction boundaries, APIs, schema, authentication,
      and user-specific authorization. Persist original impact and notification
      history before reversals can be processed.
- [ ] B2 calls B1 deterministic functions instead of reimplementing business
      rules; validate blocking issues before processing.
- [ ] B3 supplies structured decision data after interpretation and maintains
      an independent benchmark oracle (do not import B1 as oracle).
- [ ] F1/F2 consume the shared API/TypeScript contract; do not call Python B1
      code from the browser or invent endpoints based on this guide.
- [ ] Notification delivery is owned outside B1; B1 only builds content/data.
- [ ] Revision planning currently classifies recipient lists only; integration
      must decide persistence and corrections and must not assume B1 executes them.
- [ ] Lifecycle helper does not authorize users or persist action transitions.

## Correctness and verification

- [ ] Verify graph direction is prerequisite → dependent in both DB and UI.
- [ ] Confirm closed items are traversed but not independently notified by default.
- [ ] Confirm redaction for both decision visibility and item visibility.
- [ ] Use `notification_id(decision_id, recipient_id, kind)` for stable identity.
- [ ] Persist reversal status/history updates and corrections transactionally.
- [ ] Run B1 tests and coverage after dependencies/schema are available.
- [ ] Run API/service tests for draft gating, cross-user access, transitions,
      persistence idempotency, and viewer redaction.
- [ ] Run independent B3 oracle comparison without sharing B1 implementation.
- [ ] Re-run reference workbook metrics. Resolve 335-vs-389 audit event conflict;
      the prior B1 audit identified 54 `approved` events as the difference.
- [ ] Run fresh end-to-end tests only after role code and contracts are available.

## Decisions still pending

- [ ] Reconcile the documented 335 audit event target with the B1 event list,
      which includes `approved` (prior run: 389).
- [ ] Confirm exact package versions and shared install mechanism.
- [ ] Confirm actual B2/F1 contract serialization and B3 replay assumptions.
- [ ] Decide how revision classifications map to persisted notifications; the
      current B1 engine has no revision execution flow.
