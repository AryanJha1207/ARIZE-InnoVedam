# Backend requests from frontend integration

These requests describe gaps observed while wiring the UI. They do not block the current frontend paths.

| Priority | Request | Current effect |
|---|---|---|
| Low | Include `questions[]` and a stable `source` value in `POST /api/decisions/interpret` responses. | The composer shows the server's `missing` field names as clarification prompts and does not claim an LLM/template source. |
| Low | Add `seq` and `ts` to audit events, or document their guaranteed ordering. | The audit timeline uses server order when these fields are absent; a merged reversal chain cannot be reliably sorted globally without a sequence. |
| Low | Add a checked-in jury response fixture or a captured non-mutating sample. | The live route exists and its response fields are confirmed from source (`results`, `issues`, `csv`, optional `score`), but the frontend has no captured response to pin in an adapter test. |
| Low | Define whether a decider can list all ReviewRequired notifications without a `decision_id`, or provide a dedicated review-queue endpoint. | The UI queries per visible Approved/Reversed decision because `mine=false` without a decision filter has no verified authorization/visibility contract. |
| Low | Publish a non-destructive endpoint or health-only sample for jury request/response validation. | `POST /api/jury/run` can create or process records, so live contract verification requires an isolated database. |

## Security boundary

The `/admin` clearance check is cosmetic. Backend admin, replay, reset, import, benchmark, and jury routes do not enforce the frontend `canSeeAdmin` role gate. Production deployment needs server-side authorization before relying on that restriction.

## Verified behavior

- `GET /api/notifications?mine=false` permits an optional decision filter and the backend restricts returned notifications by decision visibility.
- `POST /api/notifications/{id}/resolve` expects `action`, not `resolution`.
- `POST /api/decisions/{id}/revise` remains unavailable and returns 501.
- `GET /api/decisions/{id}/acknowledgements` is available only to the decider or the decider's manager; the prior capture as an Internal non-decider returned 403.
- `GET /api/audit` accepts `decision_id` and `limit`; the backend does not return stable `seq`/`ts` fields or accept a `chain` query.
- A read-only health request on port 8000 returned `{"ok":true}`. The process had the repository workbook open and its database path was not verified as disposable; no admin or lifecycle mutation was sent to it.
