# RIPPLE Intelligence — Complete Website Workflow

This document describes the end-to-end user, data, and governance workflows of the **RIPPLE Intelligence** web application (`frontend/` + `backend/`).

---

## 1. High-Level Navigation & Access Flow

```mermaid
flowchart TD
    A["Visit App (/)"] --> B{"Authenticated Session?"}
    B -- "No" --> C["/login (Sign-In Page)"]
    C -->|"POST /api/auth/login (Token) or Evaluator Switch"| D["UserProvider + SWR Cache Reset"]
    B -- "Yes" --> D
    D --> E{"DefaultLandingRedirect"}
    E -- "Manager or Confidential" --> F["/overview"]
    E -- "Internal Specialist / Associate" --> G["/my-tasks"]

    F --> H["/decisions (Draft -> Approve -> Reverse)"]
    F --> I["/impact-explorer (Dynamic DAG & Linking)"]
    G --> J["/notifications (Inbox & Review Queue)"]
    H -->|"EntityLink (decision_id)"| I
    G -->|"EntityLink (work_id)"| I
    I -->|"Open in Decisions"| H
    F --> K["/employees?emp=ID (Directory & Org Chart)"]
    F --> L["/audit-history (Event Timeline)"]
    F --> M["/access-control (Clearance & Redaction View)"]
    F --> N{"Confidential Clearance?"}
    N -- "Yes" --> O["/admin (Import, Replay, Benchmark, Reset)"]
    N -- "No" --> F
```

---

## 2. Authentication & Session Lifecycle

1. **Route Guard (`RequireAuth` in `frontend/src/router.tsx`)**
   - Every protected route wraps `<AppShell />` inside `<RequireAuth />`.
   - If `user` is `null`, the user is redirected to `/login?next=<requested_path>`.
2. **Enterprise Sign-In (`/login` in `frontend/src/pages/Login/index.tsx`)**
   - Users sign in with **Employee ID or Work Email** (e.g., `E030` or `e030@ripple.local`) and **Workspace Password** (default demo passcode: `ripple`), with an optional **Keep me signed in** toggle.
   - Calls `POST /api/auth/login` (`backend/app/api/auth.py`), which validates credentials and issues an HMAC-SHA256 signed Bearer token (`backend/app/services/auth.py`).
   - An optional secondary **Open evaluator quick-switch** modal is available at the bottom of the card for testing different clearance levels (`Internal` vs `Confidential`).
3. **Session Hydration & Switching (`frontend/src/state/user.tsx`)**
   - On page load, `UserProvider` reads `ripple_auth_token` (`localStorage` or `sessionStorage`) and calls `GET /api/auth/me` (or resolves from `sessionStorage` in mock mode).
   - Every API request attaches `Authorization: Bearer <token>` and `X-User: <employee_id>`.
   - On login or logout, all SWR caches are cleared (`mutate(() => true, undefined, { revalidate: false })`) so data from one clearance level never flashes for another user.

---

## 3. Decision Creation, Approval & Reversal Lifecycle (`/decisions`)

```mermaid
sequenceDiagram
    participant U as User (Decider / Manager)
    participant C as DecisionComposer
    participant API as Backend / Mock Store
    participant G as Program DAG & BFS Engine
    participant N as Recipients (/notifications & /my-tasks)

    U->>C: Enter plain-English decision text
    C->>API: POST /api/decisions/interpret
    API-->>C: Returns program_id, decision_type, root_work_id, missing[]
    C->>G: Render clickable Program Graph & live Blast Radius
    U->>C: Click "Save as Draft" or "Save & Approve"
    C->>API: POST /api/decisions (Status: Draft, Processed: false)
    API-->>U: Opens DecisionWorkflowDrawer (0 notifications sent)
    U->>API: Click "Approve" -> ConfirmDialog -> POST /api/decisions/{id}/approve
    API->>G: Run BFS from root_work_id across dependencies
    G-->>API: Return Root, Direct, Indirect impacts + Closed (R3) exclusions
    API->>N: Create Pending action notifications for Open item owners
    API-->>U: Update Drawer to Approved (Impact & Recipients tabs populated)
```

### Step-by-Step Behaviour
1. **Plain-English Intake & AI Interpretation (`DecisionComposer` in `frontend/src/pages/ripple/Decisions/index.tsx`)**
   - Typing or choosing a quick template triggers `POST /api/decisions/interpret` after a 600ms debounce.
   - Extracts `decision_type`, `program_id`, and `root_work_id`. If ambiguous (`needs_clarification`), inline dropdowns appear to resolve missing fields.
   - **Live Blast Radius Preview**: Once `program_id` is known, the composer loads the program's graph and lets the user click any work node to set `root_work_id` while previewing its downstream blast radius (`Blast radius: X items`).
   - **Clearance Guard**: `Internal` users cannot create `Confidential` drafts (preventing self-redaction lockout where the creator couldn't approve their own draft).
2. **Draft Stage (Zero Side Effects)**
   - Clicking **Save as Draft** creates a `Draft` (`processed: false`). No notifications are sent and no database/impact records are committed.
   - Clicking **Save & Approve** saves the draft and immediately triggers approval.
3. **Preview & Approval (`DecisionWorkflowDrawer`)**
   - **Preview impact** calls `GET /api/decisions/{id}/preview` to inspect what would be affected before committing.
   - **Approve** (available only to the decider or their manager via `canActOnDecision` in `frontend/src/lib/roles.ts`) opens a `ConfirmDialog` showing the impact & recipient count, then calls `POST /api/decisions/{id}/approve`.
   - Approval transitions status to `Approved` (`processed: true`), computes **Root → Direct → Indirect** impacts, excludes `Closed` work items from notification (Rule R3), and generates `Pending` notifications for every affected `Open` item owner.
4. **Reversal**
   - Clicking **Reverse** on an `Approved` decision calls `POST /api/decisions/{id}/reverse`, creating a linked `Reverse` decision (`reverses_id`) and reconciling prior notifications (`Withdrawn` or `ReviewRequired` for items already in progress).

---

## 4. Dynamic Impact Explorer & Interactive Linking (`/impact-explorer`)

Implemented in `frontend/src/pages/ripple/ImpactExplorer/index.tsx` and `frontend/src/lib/graphLayout.ts`:

1. **Curated Key Decisions Selector**
   - Displays the **Top 10 Key Decisions** across distinct programs (`P001`–`P012`) plus any newly created `D*` drafts/decisions.
2. **Two Clarity Modes**
   - **Impact Path (Default)**: Shows only the active decision card connected into the **Root → Direct → Indirect** impacted chain with zero unrelated clutter.
   - **Full Program**: Displays the complete program dependency DAG (`W*` nodes), positioning the active decision card cleanly above the root node, and reveals `Team` and `Status` filters.
3. **Dynamic Layout & Controls**
   - `computeLayeredGraphLayout` performs longest-path topological layering and barycenter crossing minimization in both **Horizontal (`LR`)** and **Vertical (`TB`)** orientations.
   - **+ Owners**: Overlays work-item owners and their departments.
   - **Link Nodes (`Linking On`)**: Enables interactive edge creation (`onConnect`) by dragging between node handles, and edge toggling (`onEdgeClick`). Any simulated link change immediately re-runs `simulateImpactBFS` and updates the **Impacted / Direct / Indirect** counts and highlighted ripple paths in real time.
4. **Node Inspector Panel**
   - Clicking any work node highlights its full upstream & downstream dependency chain on the canvas and displays its propagation path (`Path`), affected owners (`Recipients`), and R3 exclusions (`Excluded`).

---

## 5. Cross-App Entity Linking & Operations Pages

All entity IDs are connected across the application via `EntityLink` (`frontend/src/components/ui/EntityLink.tsx` & `frontend/src/lib/links.ts`):

- **`/overview` (`Overview/index.tsx`)**:
  - Displays KPI cards, interactive **Recharts** visualizations (**Decisions by status**, **My actions by status**, **Decisions over time**), Impact by team, Recent decisions (with clickable `decision_id` links), Pending actions, and Activity feed.
- **`/my-tasks` (`MyTasks/index.tsx`)**:
  - Kanban Board & List view for notifications assigned to the signed-in user (`Pending`, `Acknowledged`, `InProgress`, `Blocked`, `Completed`, `System`).
  - Users can transition task statuses (`Acknowledge`, `InProgress`, `Completed`, `Blocked` with a required note) and click any `decision_id` or `work_id` pill to jump directly to `/decisions` or `/impact-explorer?decision=...&work=...`.
- **`/notifications` (`Notifications/index.tsx`)**:
  - Scoped inbox for the active user's notifications (`Needs action`, `Corrections`, `Closed`, `All`) plus a **Review Queue** for managers/deciders to resolve `ReviewRequired` items (`Withdraw` or `Mark compensated`).
- **`/employees` (`Employees/index.tsx`)**:
  - Searchable Employee directory, Team breakdown, and Manager-to-Direct-Reports Org chart. Supports `?emp=<id>` deep-linking to auto-open an employee's profile drawer.
- **`/access-control` (`AccessControl/index.tsx`)**:
  - Demonstrates clearance-based redaction (`Internal` vs `Confidential`) side-by-side.
- **`/audit-history` (`AuditHistory/index.tsx`)**:
  - Chronological audit log with reversal-chain toggle, CSV export, and clickable `Actor` / `Decision` entity links.
- **`/admin` (`Admin/index.tsx`, `Confidential` clearance only)**:
  - Workbook import, sequential decision replay, ground-truth benchmark evaluation (Precision / Recall / F1), and database state reset.
- **`/settings` (`Settings/index.tsx`)**:
  - Workspace preferences, default landing page override, and session controls.

---

## 6. Live Backend vs. Standalone Mock Mode

- **Live Backend Mode**: Calls FastAPI endpoints under `/api/*` (`backend/app/main.py`) backed by SQLite (`ripple.db`).
- **Mock Mode (`VITE_USE_MOCKS=1`)**: Uses `frontend/src/api/mocks.ts` with:
  - Dynamic text interpretation (`getMockInterpret`)
  - Distinct per-program DAG topologies (`getMockGraph(programId)`)
  - Real-time BFS impact & notification generation (`buildImpactAndNotifications`)
  - `sessionStorage` persistence (`ripple_mock_decisions_v1`, `ripple_mock_notifs_v1`) so newly created drafts, approvals, impact trees, and recipient notifications persist across page reloads.
