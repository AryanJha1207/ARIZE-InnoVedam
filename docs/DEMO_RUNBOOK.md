# Ripple Intelligence — 6-Minute Demo Runbook

This runbook guides a live or recorded evaluation of Ripple Intelligence against the benchmark criteria:
1. Baseline Ingestion & Replay
2. Draft Handling (Zero Notifications)
3. Impact Discovery & Stakeholder Selection (R1, R2, R3)
4. Confidentiality & Redacted View (R4)
5. Action Tracking & Transitions
6. Reversals & Reconciliation (R5)
7. Development Split Benchmark

---

## Prerequisites

Start the API server:
```bash
make dev
# API running at http://localhost:8000
# UI running at http://localhost:5173 (if present)
```

Export base URL and query an admin user:
```bash
export BASE="http://localhost:8000"
export ADMIN="E001"
```

---

## Step 1: Baseline Ingestion & Replay (0:00 – 1:00)

**Goal:** Establish the clean baseline of 60 workbook decisions.

```bash
# 1. Reset derived state
curl -s -X POST -H "X-User: $ADMIN" $BASE/api/reset | jq .

# 2. Replay all workbook decisions
curl -s -X POST -H "X-User: $ADMIN" -H "Content-Type: application/json" \
  -d '{"split":"all"}' $BASE/api/replay | jq .

# 3. Verify dashboard counts
curl -s -H "X-User: $ADMIN" $BASE/api/dashboard | jq .
```

**Expected Outcome:**
- `decisions_approved`: 54
- `decisions_draft`: 6
- `actions_pending`: 183
- `actions_withdrawn`: 19
- `review_required`: 0

---

## Step 2: Decision Intake & Draft Gate (1:00 – 2:00)

**Goal:** Submit a decision via free-text; verify R1 (Draft produces zero notifications).

```bash
# Submit new decision text
DRAFT_RESP=$(curl -s -X POST -H "X-User: $ADMIN" -H "Content-Type: application/json" \
  -d '{
    "text": "Reschedule: Launch assets for program 03; move milestone by 3 working days.",
    "visibility": "Internal",
    "program_id": "P003",
    "root_work_id": "W021",
    "decision_type": "Reschedule"
  }' $BASE/api/decisions)

DRAFT_ID=$(echo "$DRAFT_RESP" | jq -r '.decision_id')
echo "Created Draft Decision: $DRAFT_ID"

# Inspect decision detail
curl -s -H "X-User: $ADMIN" $BASE/api/decisions/$DRAFT_ID | jq '{status, note, notifications_count: (.notifications | length)}'
```

**Expected Outcome:**
- `status`: `"Draft"`
- `note`: `"Draft: no impact analysis or notifications were created."`
- `notifications_count`: `0`

---

## Step 3: Approval & Impact Discovery (2:00 – 3:00)

**Goal:** Approve the draft; verify transitive reachability (R2) and recipient selection (R3).

```bash
# Approve the draft as decider ($ADMIN)
curl -s -X POST -H "X-User: $ADMIN" $BASE/api/decisions/$DRAFT_ID/approve | \
  jq '{status, impacts_count: (.impacts | length), recipients}'
```

**Expected Outcome:**
- `status`: `"Approved"`
- `impacts`: Root `W021` plus transitive downstream work items.
- `recipients`: Distinct owners of Open affected items. Exactly 1 notification per recipient.

---

## Step 4: Confidentiality & Restricted View (3:00 – 4:00)

**Goal:** Demonstrate R4 confidentiality protection for an un-cleared employee.

Find an Internal clearance employee and inspect Confidential decision `B008`:
```bash
# Find an Internal employee
INTERNAL_EMP=$(curl -s $BASE/api/employees | jq -r '.[] | select(.clearance=="Internal") | .employee_id' | head -1)
echo "Viewing as Internal employee: $INTERNAL_EMP"

# Inspect Confidential decision B008 as decider (E030 - Confidential clearance)
curl -s -H "X-User: E030" $BASE/api/decisions/B008 | jq '{decision_text, decider_id, root_work_id}'

# Inspect Confidential decision B008 as Internal employee
curl -s -H "X-User: $INTERNAL_EMP" $BASE/api/decisions/B008 | jq '{decision_text, decider_id, root_work_id, note}'
```

**Expected Outcome:**
- **Decider sees:** full decision text `"Suspend: Security review for program 08..."`, `decider_id: "E030"`, `root_work_id: "W080"`.
- **Internal viewer sees:** `decision_text: "Confidential decision"`, `decider_id: "REDACTED"`, `root_work_id: "REDACTED"`, `note: "Restricted view: confidential decision"`.

---

## Step 5: Action Tracking & State Transitions (4:00 – 5:00)

**Goal:** Recipient acknowledges their notification; state machine enforces allowed transitions.

```bash
# Get pending notification for recipient E012
NOTIF_ID=$(curl -s -H "X-User: E012" "$BASE/api/notifications?mine=true&status=Pending" | jq -r '.[0].notification_id')
echo "Transitioning notification: $NOTIF_ID"

# 1. Recipient acknowledges
curl -s -X POST -H "X-User: E012" -H "Content-Type: application/json" \
  -d '{"to": "Acknowledged"}' $BASE/api/notifications/$NOTIF_ID/transition | jq '{notification_id, status}'

# 2. Recipient moves to InProgress
curl -s -X POST -H "X-User: E012" -H "Content-Type: application/json" \
  -d '{"to": "InProgress"}' $BASE/api/notifications/$NOTIF_ID/transition | jq '{notification_id, status}'
```

**Expected Outcome:**
- Notification status transitions smoothly: `Pending` → `Acknowledged` → `InProgress`.
- Attempting invalid transitions (e.g., `InProgress` → `Pending`) returns 409 Conflict.

---

## Step 6: Decision Reversals & Reconciliation (5:00 – 5:45)

**Goal:** Reverse decision `B008`; verify R5 (same scope, active items become ReviewRequired, corrections emitted).

```bash
# Reverse B008 as decider E030
curl -s -X POST -H "X-User: E030" $BASE/api/decisions/B008/reverse | \
  jq '{decision_id, reverses_id, status, notifications_count: (.notifications | length)}'

# Check prior notification status
curl -s -H "X-User: E012" "$BASE/api/notifications?mine=true" | \
  jq '.[] | select(.notification_id=="'$NOTIF_ID'") | {notification_id, status}'
```

**Expected Outcome:**
- New reversal decision created in `Approved` status targeting `B008`.
- In-progress notification on `B008` transitions to `ReviewRequired`.
- New `correction` notification sent to `E012`.

---

## Step 7: Benchmark Dev Evaluation (5:45 – 6:00)

**Goal:** Verify automated benchmark endpoint on dev split.

```bash
curl -s -X POST -H "X-User: $ADMIN" -H "Content-Type: application/json" \
  -d '{"split": "dev"}' $BASE/api/replay | jq .
```

**Expected Outcome:**
- 48 dev decisions processed sequentially with zero errors.
