# Ripple Intelligence — API Contract

Version: 1.0.0
Author: B2 (Integrator)

## 1. Authentication & Common Headers
All protected endpoints require:
- `X-User`: Employee ID of the active caller (e.g., `E001`, `E012`, `E030`).
- If missing or employee unknown: `HTTP 401` with body `{"error":{"code":"unauthenticated","message":...}}`.

## 2. Standard Error Response
```json
{
  "error": {
    "code": "validation_error | unauthenticated | forbidden | not_found | conflict | internal_error",
    "message": "Human readable explanation",
    "details": {}
  }
}
```

## 3. Endpoints & Fixture Map

| Method | Path | Auth | Mock Fixture / Return | Status |
|---|---|---|---|---|
| GET | `/api/health` | No | `{"ok":true}` | 200 |
| GET | `/api/employees` | No | `employees.json` | 200 |
| POST | `/api/import` | Yes | `import_report.json` | 200 |
| POST | `/api/replay` | Yes | `{"processed":54,"held_drafts":6}` | 200 |
| POST | `/api/reset` | Yes | `{"ok":true}` | 200 |
| GET | `/api/org/summary` | Yes | `org_summary.json` | 200 |
| GET | `/api/dashboard` | Yes | `dashboard.json` | 200 |
| GET | `/api/programs/{program_id}/graph` | Yes | `graph_P008_as_E012.json` | 200 |
| POST | `/api/decisions/interpret` | Yes | `interpret_ok.json` (or `interpret_needs_clarification.json`) | 200 |
| POST | `/api/decisions` | Yes | `decision_detail_draft_created.json` | **201** |
| GET | `/api/decisions` | Yes | `decisions_list_as_E012.json` | 200 |
| GET | `/api/decisions/{id}` | Yes | `decision_detail_*` (conditional on ID / role) | 200 |
| GET | `/api/decisions/{id}/preview` | Yes | `decision_preview_draft.json` | 200 |
| POST | `/api/decisions/{id}/approve` | Yes | `decision_detail_B008_decider_E030_after_reversal.json` | 200 |
| POST | `/api/decisions/{id}/process` | Yes | `decision_detail_B008_decider_E030_after_reversal.json` | 200 |
| POST | `/api/decisions/{id}/reverse` | Yes | `decision_detail_B010_reversal_E030.json` | 200 |
| POST | `/api/decisions/{id}/revise` | Yes | `decision_detail_B010_reversal_E030.json` | 200 |
| POST | `/api/decisions/{id}/explain` | Yes | `explain_response.json` | 200 |
| GET | `/api/notifications` | Yes | `notifications_B008_before_reversal.json` (if decision_id=B008) else `notifications_mine_E012.json` | 200 |
| POST | `/api/notifications/{id}/transition` | Yes | `notification_transition_response.json` | 200 |
| POST | `/api/notifications/{id}/resolve` | Yes | `notification_transition_response.json` | 200 |
| GET | `/api/audit` | Yes | `audit_B008_B010_as_decider.json` (if E030) else `audit_B008_B010_as_E012.json` | 200 |
| POST | `/api/benchmark/run` | Yes | `benchmark_holdout_example.json` | 200 |
