# Frontend live E2E walkthrough

Run against a throwaway backend database and `http://localhost:5173`. Select every decision and notification by querying the live API; do not reuse fixed IDs. Start with `GET /api/employees` to choose a Confidential manager, an Internal recipient who owns open impacted work, an auditor, and an Internal viewer. Choose an existing processed Internal decision with a recipient for the reversal flow, or create and process a draft as described below.

| # | Persona | Click path | Expected result | Done |
|---|---|---|---|---|
| 1 | Confidential manager | Sign in at `/login` → `/decisions` → Create decision; select program/work/type from live results and save Draft | New draft appears in the live list; no browser storage contains decision text | [ ] |
| 2 | Confidential manager | Open the draft → Interpret/clarify → Preview | Server-returned interpretation and preview appear; missing fields are shown without invented questions or source labels | [ ] |
| 3 | Confidential manager/decider | Draft detail → Approve → confirm → Process | Status moves to Approved/processed and live impact/notifications appear | [ ] |
| 4 | Internal recipient | Sign in → `/notifications`; query `GET /api/notifications?mine=true`, select a Pending notification; inspect Decisions, Impact Explorer, Search, and NotificationPanel for the same decision | Restricted content stays Redacted across the inbox, decision detail, graph, search, and panel; safe context and only the recipient's own items appear; Acknowledge succeeds | [ ] |
| 5 | Internal recipient | Notification detail → Block; enter a note → Move to In progress | Block requires a note; the server accepts only allowed transitions and refreshed status matches | [ ] |
| 6 | Internal recipient | Notification detail → Complete | Notification reaches Completed; a direct Pending → Completed attempt is disabled with an explanation | [ ] |
| 7 | Confidential decider | `/decisions` → select the processed decision → Acknowledgements | Pending acknowledgement list reflects the recipient action; unauthorized users receive the server's 403 message | [ ] |
| 8 | Confidential decider | Processed decision detail → Reverse → confirm | A reversal is created from stored scope; prior Pending notices withdraw and acted-on notices may require review | [ ] |
| 9 | Internal recipient | `/notifications` → Corrections / Needs review | Correction links to the reversal; the notification is `ReviewRequired` where compensation is needed and restricted text remains Redacted | [ ] |
| 10 | Confidential decider | Notifications → Review queue → select the `ReviewRequired` item → Withdraw or Mark compensated → confirm | Resolve request sends backend field `action`; item leaves the open queue after refresh | [ ] |
| 11 | Auditor / Confidential manager | `/audit-history` → filter by queried decision → open reversal chain; then `/access-control` → Access Preview → choose an Internal employee | Audit details honor redaction; Access Preview compares the decider and selected viewer using `asUser`, and shows only server-returned fields | [ ] |
| 12 | Confidential admin | `/admin` → Replay with `dev` → type `CONFIRM`; then Benchmark with `dev` | Each operation requires its confirmation; results render from server fields. Do not select holdout except for the explicitly approved final run | [ ] |

## Query rules

- Use `GET /api/decisions` and filter returned `status`, `visibility`, and `processed` fields to choose a suitable decision. Use its actual `decision_id` for the UI URL/query.
- Use `GET /api/notifications?mine=true` as the recipient. For a decider's review queue, query `GET /api/notifications?mine=false&decision_id=<queried-id>` once per visible Approved/Reversed decision; the backend does not provide a verified unbounded decider queue.
- Choose employees by `clearance`, `role`, and `manager_id` from `GET /api/employees`; never assume employee IDs.

## Current execution status

Not walked against a live UI/backend in this workspace. A read-only health request returned `{"ok":true}`, but the process on port 8000 has the repository workbook open and its database path is not verified as disposable. The isolated backend could not bind there. No lifecycle, jury, import, replay, reset, or benchmark request was sent to that process. The checklist remains ready for QA against a disposable server.
