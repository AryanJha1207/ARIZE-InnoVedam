#!/usr/bin/env bash
set -euo pipefail
BASE=${BASE:-http://localhost:8000}
PASS=0
FAIL=0

req() { # method path user [json] expected_status
  local m=$1 p=$2 u=$3 d=${4:-} want=${5:-200}
  local out code
  if [ -n "$d" ]; then out=$(curl -s -w "\n%{http_code}" -X "$m" -H "X-User: $u" -H "Content-Type: application/json" -d "$d" "$BASE$p")
  else out=$(curl -s -w "\n%{http_code}" -X "$m" -H "X-User: $u" "$BASE$p"); fi
  code=${out##*$'\n'}; body=${out%$'\n'*}
  if [ "$code" = "$want" ]; then
    echo "ok   $m $p -> $code"
    PASS=$((PASS+1))
  else
    echo "FAIL $m $p -> $code (want $want)"
    echo "$body" | head -5
    FAIL=$((FAIL+1))
  fi
}

echo "=== Ripple Intelligence Smoke Test ==="
echo "Target: $BASE"
echo ""

# 1. Health (public)
echo "--- Health ---"
req GET /api/health "" "" 200

# 2. Employees (public)
echo "--- Employees ---"
req GET /api/employees "" "" 200

# Pick an admin-ish user for most calls
ADMIN=E001

# 3. Import
echo "--- Import ---"
req POST /api/import "$ADMIN" "" 200

# 4. Replay
echo "--- Replay ---"
req POST /api/replay "$ADMIN" '{"split":"dev"}' 200

# 5. Org summary
echo "--- Org Summary ---"
req GET /api/org/summary "$ADMIN" "" 200

# 6. Dashboard
echo "--- Dashboard ---"
req GET /api/dashboard "$ADMIN" "" 200

# 7. Decisions list
echo "--- Decisions ---"
req GET /api/decisions "$ADMIN" "" 200

# 8. Decision detail — pick B001 (a workbook decision)
echo "--- Decision Detail ---"
req GET /api/decisions/B001 "$ADMIN" "" 200

# 9. Decision detail — restricted as Internal user
# Find an Internal employee from employees
INTERNAL=$(curl -s "$BASE/api/employees" | python3 -c "
import json,sys
emps=json.load(sys.stdin)
for e in emps:
    if e['clearance']=='Internal':
        print(e['employee_id']); break
" 2>/dev/null || echo "E002")

echo "--- Decision Detail (Internal viewer=$INTERNAL) ---"
# Try a Confidential decision (B008 is typically Confidential)
req GET "/api/decisions/B008" "$INTERNAL" "" 200

# 10. Create draft
echo "--- Create Draft ---"
req POST /api/decisions "$ADMIN" '{"text":"Reschedule: Launch assets for program 03; move milestone by 3 working days.","visibility":"Internal","program_id":"P003","root_work_id":"W021","decision_type":"Reschedule"}' 201

# 11. Approve a draft (find the new decision)
DRAFT_ID=$(curl -s -H "X-User: $ADMIN" "$BASE/api/decisions?status=Draft" | python3 -c "
import json,sys
decs=json.load(sys.stdin)
ui=[d for d in decs if d.get('decision_id','').startswith('D')]
print(ui[-1]['decision_id'] if ui else '')
" 2>/dev/null || echo "")

if [ -n "$DRAFT_ID" ]; then
  echo "--- Preview ---"
  req GET "/api/decisions/$DRAFT_ID/preview" "$ADMIN" "" 200
  echo "--- Approve ---"
  req POST "/api/decisions/$DRAFT_ID/approve" "$ADMIN" "" 200
fi

# 12. Notifications mine
echo "--- Notifications (mine) ---"
# Use a known recipient
RECIPIENT=$(curl -s -H "X-User: $ADMIN" "$BASE/api/notifications?mine=false" | python3 -c "
import json,sys
ns=json.load(sys.stdin)
if ns: print(ns[0]['recipient_id'])
else: print('')
" 2>/dev/null || echo "")

if [ -n "$RECIPIENT" ]; then
  req GET "/api/notifications?mine=true" "$RECIPIENT" "" 200
fi

# 13. Transition — acknowledge first pending notification
if [ -n "$RECIPIENT" ]; then
  NID=$(curl -s -H "X-User: $RECIPIENT" "$BASE/api/notifications?mine=true&status=Pending" | python3 -c "
import json,sys
ns=json.load(sys.stdin)
if ns: print(ns[0]['notification_id'])
else: print('')
" 2>/dev/null || echo "")
  if [ -n "$NID" ]; then
    echo "--- Transition Acknowledge ---"
    req POST "/api/notifications/$NID/transition" "$RECIPIENT" '{"to":"Acknowledged"}' 200
  fi
fi

# 14. Audit
echo "--- Audit ---"
req GET /api/audit "$ADMIN" "" 200

# 15. Graph
echo "--- Graph ---"
req GET /api/programs/P008/graph "$ADMIN" "" 200

# 16. Explain (if B3 landed)
echo "--- Explain (B3 seam: 200 or 404/501 if pending B3) ---"
out=$(curl -s -w "\n%{http_code}" -X POST -H "X-User: $ADMIN" "$BASE/api/decisions/B008/explain")
code=${out##*$'\n'}
if [ "$code" = "200" ] || [ "$code" = "404" ] || [ "$code" = "501" ]; then
  echo "ok   POST /api/decisions/B008/explain -> $code (optional B3)"
  PASS=$((PASS+1))
else
  echo "FAIL POST /api/decisions/B008/explain -> $code"
  FAIL=$((FAIL+1))
fi

# 17. Benchmark (B3 seam: 200 or 501 if pending B3)
echo "--- Benchmark (B3 seam: 200 or 501) ---"
out=$(curl -s -w "\n%{http_code}" -X POST -H "X-User: $ADMIN" -H "Content-Type: application/json" -d '{"split":"dev"}' "$BASE/api/benchmark/run")
code=${out##*$'\n'}
if [ "$code" = "200" ] || [ "$code" = "501" ]; then
  echo "ok   POST /api/benchmark/run -> $code (optional B3)"
  PASS=$((PASS+1))
else
  echo "FAIL POST /api/benchmark/run -> $code"
  FAIL=$((FAIL+1))
fi

# 18. Error cases
echo "--- Error Cases ---"
# No X-User -> 401
out=$(curl -s -w "\n%{http_code}" "$BASE/api/decisions")
code=${out##*$'\n'}
if [ "$code" = "401" ]; then echo "ok   GET /api/decisions (no user) -> 401"; PASS=$((PASS+1)); else echo "FAIL GET /api/decisions (no user) -> $code (want 401)"; FAIL=$((FAIL+1)); fi

# Unknown user -> 401
req GET /api/decisions "NONEXISTENT" "" 401

# 404
req GET /api/decisions/NONEXISTENT "$ADMIN" "" 404

echo ""
echo "=== Results: $PASS passed, $FAIL failed ==="
[ "$FAIL" -eq 0 ] || exit 1
