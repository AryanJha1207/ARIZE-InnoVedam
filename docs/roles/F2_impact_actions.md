# ROLE F2 — Frontend: Impact Explorer (graph) & Action Centre (Frontend 2)

## Mission
You build the two screens that *show the product's value*: the **Impact Explorer** (why each work item is affected or not) and the **Action Centre** (recipient-specific, redacted notifications with acknowledgement and progress). These screens carry the jury's visible evidence for impact accuracy, redaction and action status.

## You OWN
`frontend/src/pages/Impact/**` · `src/pages/Actions/**` · `src/components/graph/**` · `src/components/actions/**`

## You must NOT touch
Scaffold/config, `src/api/**`, `src/state/**`, `src/components/common/**`, `types.ts`, routing (all F1), any `backend/`, `contracts/`. Need a new shared component or API function? Ask F1 (they own them) — meanwhile build it locally inside your own folders.

## Depends on
`contracts/API_CONTRACT.md`, `frontend/src/types.ts`, `contracts/fixtures/*.json`, and F1's (published within ~2h) `api` client, `useCurrentUser`, common components (`StatusBadge`, `RedactedBadge`, `Loading`, `EmptyState`, `ErrorBanner`, `Page`). Until then import fixtures directly (`import x from "../../../../contracts/fixtures/…json"`) and keep your data access behind one small hook per page so swapping to `api.*` is a one-line change.

Routes (F1 wires them to your page components, which you export as default): `/impact/:decisionId` → `ImpactPage`, `/actions` → `ActionsPage`.

## Deliverables (in order)
**H0–2** Read contract §2 (restricted view) and §3; open the fixtures: `decision_detail_B008_decider_E030_after_reversal.json`, `…internal_viewer_E012.json`, `graph_P008_as_E012.json`, `notifications_*`. Install `@xyflow/react` (React Flow) — it is yours to add to `package.json` (coordinate the one-line edit with F1 in the PR).

**H2–9 (P0) Impact Explorer** `/impact/:decisionId`
1. Fetch `getDecision(id)` (impact, excluded, recipients) + `getProgramGraph(detail.decision.program_id)`.
2. React Flow canvas: nodes = the program's 10 work items, **edges `source→target` = prerequisite→dependent** (arrows show impact direction). Auto-layout with a simple layered layout by `depth` (or `dagre`); keep it deterministic.
3. Node styling: **root** (strong accent), **direct**, **indirect** (lighter), **closed & traversed** (dashed border + "closed — owner not notified"), **unaffected** (greyed, from `excluded`), **restricted** (lock icon, label "Restricted", no deliverable/owner — data arrives null). Do not rely on colour alone (icons/labels/patterns for accessibility).
4. Side panel on node click: deliverable, owner, team, status, due date, **why** (`ImpactItem.reason` — the path `W080 → W074 → W075`), will-be-notified yes/no, and for unaffected nodes the exclusion reason. Legend + counts (direct/indirect/closed/unaffected). Tab "Recipients": list of recipient ids with their items (for restricted views the server returns only the viewer's own).
5. If `decision.status==="Draft"`: show the preview banner from `note` and no recipients; if `Reversed`/reversal decision: show badge and a link to the related decision (`reverses`/`reversed_by`).

**H9–16 (P0) Action Centre** `/actions`
6. List `listNotifications({mine:true})` for the current "view as" user: cards with kind (action / **correction**), related decision, items (`content.your_items`), status chip, timestamps, `content.message`. If `content.redacted` → show a clear "Confidential context hidden" treatment and the `safe_context`; **never** render `decision_text` when null.
7. Actions per card based on allowed transitions (contract): Pending → Acknowledge / Block; Acknowledged → Start / Block; InProgress → Complete / Block; Blocked → Resume. Optional note field. Call `api.transition`; optimistic update + rollback on `409 invalid_transition`/`403 forbidden` (show message).
8. Status filter tabs: Pending · Acknowledged · In progress · Completed · Withdrawn · Needs review. `Withdrawn` cards are read-only with "Withdrawn by reversal of B0xx"; `ReviewRequired` cards show "Needs a decision" (read-only for recipients).
9. Manager/decider view (when the viewer is the decider or manager): "Decision progress" table: per recipient status counts for a chosen decision (`listNotifications({decision_id})`), plus `resolve` buttons (`withdraw` / `compensated`) on `ReviewRequired` rows (`api.resolveReview`).

**H16–20 (P1/P2) Polish & demo support**
10. Skeleton loaders, empty states, error banners; node/edge animations kept subtle; responsive ≥1024px; keyboard navigation for the panel; print-friendly impact summary.
11. Rehearse the demo (below) end-to-end with F1 and B2; file bugs against owners rather than patching their files.

## Acceptance
- Impact view for B008 shows exactly W080, W074, W075, W076 as affected (W076 closed/dashed, owner not notified) and 6 greyed-out unaffected items; viewing as E012 shows locks for Confidential nodes and only E012's own item in details.
- Action Centre as E012 shows the redacted notification (no "Suspend", no "E030", no decision text); as E030 shows the full one.
- Illegal transitions are impossible from the UI and handled if forced; `npm run build` passes.

## Pitfalls
Edge direction is **prerequisite → dependent** (don't flip it); nodes with `restricted:true` have null fields — render a placeholder, never `undefined`; one notification per recipient lists several items; corrections have `supersedes_id` — show the link to the action they withdraw; clear/refetch data when the view-as user changes.
