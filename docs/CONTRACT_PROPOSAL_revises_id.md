# Contract Proposal: Expose `revises_id` in Public API

**Status:** Proposed (awaiting F1/B2 approval)
**Author:** B2 Integrator
**Date:** 2026-11-28

## Background

The `decisions` table already has a `revises_id` column (added in P3, DB-only). Currently it is not exposed through the API schemas or the frontend contract. This proposal adds minimal changes to surface revision relationships.

## Option Analysis

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| **(i) DB-only** ✅ | Keep `revises_id` in DB, expose only in audit detail | Zero contract change, safe | Invisible to frontend |
| **(ii) Reuse `reverses_id`** ❌ | Overload `reverses_id` for revisions | No schema change | Wrong semantics; confuses reversal and revision flows |
| **(iii) Add to contract** | Add `revises_id` to `Decision`, `DecisionDetail`, `DecisionSummary`, types.ts | Full visibility; frontend can show revision chains | Requires coordinated schema change |

**Decision:** Implement **(i)** now. This document proposes the lines needed for **(iii)** when approved.

---

## Proposed Changes

### 1. `backend/app/schemas.py`

```python
# In class Decision:
    revises_id: str | None = None    # add after reverses_id

# In class DecisionDetail:
    revises_id: str | None = None    # add after reverses_id
    revised_by: str | None = None    # add after reversed_by

# In class DecisionSummary:
    revises_id: str | None = None    # add after reverses_id
```

### 2. `contracts/API_CONTRACT.md`

Add to Decision response schema:
```
| revises_id    | string \| null | ID of original decision this revises (null if not a revision) |
| revised_by    | string \| null | ID of the revision decision (null if not revised) |
```

### 3. `frontend/src/types.ts` (F1 to implement)

```typescript
interface Decision {
  // ... existing fields ...
  revises_id: string | null;
}

interface DecisionDetail extends Decision {
  // ... existing fields ...
  revised_by: string | null;
}
```

### 4. Contract Fixture: `contracts/fixtures/decision_detail_revision.json`

```json
{
  "decision_id": "D001",
  "revises_id": "B010",
  "revised_by": null,
  "status": "Approved",
  "impacts": [],
  "notifications": [],
  "audit_events": [],
  "review_items": []
}
```

## Notes for B1

- `plan_revision(org, original_decision, new_root_work_id)` is **not found** in `core/`. B2 needs this function to implement the full revision flow. Without it, `POST /api/decisions/{id}/revise` returns 501.
- Expected signature: `plan_revision(org: Org, original: dict, new_root: str) -> RevisionPlan` where `RevisionPlan` classifies each recipient as `keep | update | withdraw | add`.
