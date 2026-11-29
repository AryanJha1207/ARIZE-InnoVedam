import type {
  Employee,
  OrgSummary,
  DashboardCounts,
  Issue,
  InterpretResult,
  DecisionDetail,
  DecisionSummary,
  ExplainResponse,
  ProgramGraph,
  Notification,
  AuditEvent,
  BenchmarkResult,
  Clearance,
  CreateDecisionRequest,
} from '@/types'
import {
  DEMO_EDGES,
  DEMO_PROGRAM_ID,
  DEMO_ROOT_WORK_ID,
  DEMO_WHITELIST_SET,
  DEMO_WORK_ITEMS,
} from '@/lib/demoConfig'

// Static imports from fixtures
import employeesFixture from '@fixtures/employees.json'
import orgSummaryFixture from '@fixtures/org_summary.json'
import dashboardFixture from '@fixtures/dashboard.json'
import importReportFixture from '@fixtures/import_report.json'
import interpretOkFixture from '@fixtures/interpret_ok.json'
import decisionDetailDraftCreatedFixture from '@fixtures/decision_detail_draft_created.json'
import decisionsListAsE012Fixture from '@fixtures/decisions_list_as_E012.json'
import decisionDetailB008DeciderE030AfterReversal from '@fixtures/decision_detail_B008_decider_E030_after_reversal.json'
import decisionDetailB008InternalViewerE012 from '@fixtures/decision_detail_B008_internal_viewer_E012.json'
import decisionDetailB010ReversalE030 from '@fixtures/decision_detail_B010_reversal_E030.json'
import decisionPreviewDraftFixture from '@fixtures/decision_preview_draft.json'
import explainResponseFixture from '@fixtures/explain_response.json'
import graphP008AsE012Fixture from '@fixtures/graph_P008_as_E012.json'
import notificationsMineE012Fixture from '@fixtures/notifications_mine_E012.json'
import notificationsB008BeforeReversalFixture from '@fixtures/notifications_B008_before_reversal.json'
import notificationTransitionResponseFixture from '@fixtures/notification_transition_response.json'
import auditB008B010AsDeciderFixture from '@fixtures/audit_B008_B010_as_decider.json'
import auditB008B010AsE012Fixture from '@fixtures/audit_B008_B010_as_E012.json'
import benchmarkHoldoutExampleFixture from '@fixtures/benchmark_holdout_example.json'
import errorForbiddenFixture from '@fixtures/error_forbidden.json'
import errorInvalidTransitionFixture from '@fixtures/error_invalid_transition.json'
import errorNeedsClarificationFixture from '@fixtures/error_needs_clarification.json'
import interpretNeedsClarificationFixture from '@fixtures/interpret_needs_clarification.json'

/**
 * Fixture-per-function mapping table:
 * --------------------------------------------------------------------------------------------------
 * Client Method             | Fixture File Used / Derivation
 * --------------------------------------------------------------------------------------------------
 * getEmployees              | employees.json
 * getOrgSummary             | org_summary.json
 * getDashboard              | dashboard.json
 * importWorkbook            | import_report.json fixture
 * replay                    | fixed { processed: 54, held_drafts: 6 } mock response
 * reset                     | { ok: true }
 * interpret                 | interpret_ok.json (or error_needs_clarification.json if triggered)
 * createDecision            | decision_detail_draft_created.json
 * listDecisions             | decisions_list_as_E012.json (redacted according to current clearance)
 * getDecision               | decision_detail_B008_*.json or decision_detail_B010_reversal_E030.json
 * previewDecision           | decision_preview_draft.json
 * approveDecision           | decision_detail_B008_decider_E030_after_reversal.json
 * processDecision           | decision_detail_B008_decider_E030_after_reversal.json
 * reverseDecision           | decision_detail_B010_reversal_E030.json
 * explainDecision           | explain_response.json
 * getProgramGraph           | graph_P008_as_E012.json
 * listNotifications         | notifications_mine_E012.json or notifications_B008_before_reversal.json
 * transition                | notification_transition_response.json
 * resolveReview             | notification_transition_response.json (status: Completed/Withdrawn)
 * getAudit                  | audit_B008_B010_as_decider.json or audit_B008_B010_as_E012.json
 * runBenchmark              | benchmark_holdout_example.json
 * --------------------------------------------------------------------------------------------------
 */

export function deepClone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj))
}

export function getMockEmployees(): Employee[] {
  return deepClone(employeesFixture) as Employee[]
}

export function getMockOrgSummary(): OrgSummary {
  const summary = deepClone(orgSummaryFixture) as unknown as OrgSummary
  if (Array.isArray(summary.programs) && !summary.programs.some((p) => p.program_id === DEMO_PROGRAM_ID)) {
    summary.programs = [{ program_id: DEMO_PROGRAM_ID, work_items: DEMO_WORK_ITEMS.length }, ...summary.programs]
  }
  return summary
}

export function getMockDashboard(): DashboardCounts {
  return deepClone(dashboardFixture) as unknown as DashboardCounts
}

export function getMockImportReport(): { ok: boolean; counts: Record<string, number>; issues: Issue[] } {
  return deepClone(importReportFixture) as { ok: boolean; counts: Record<string, number>; issues: Issue[] }
}

export function getMockReplay(): { processed: number; held_drafts: number } {
  return { processed: 54, held_drafts: 6 }
}

export function getMockInterpret(text?: string): InterpretResult {
  if (text && (text.toLowerCase().includes('push it by a week') || text.toLowerCase().includes('push it') || text.toLowerCase().includes('unclear'))) {
    return deepClone(interpretNeedsClarificationFixture) as unknown as InterpretResult
  }
  const base = deepClone(interpretOkFixture) as unknown as Record<string, unknown>
  if (!text) return base as unknown as InterpretResult

  const target = (typeof base.interpretation === 'object' && base.interpretation !== null
    ? base.interpretation
    : base) as Record<string, unknown>

  const lower = text.toLowerCase()
  if (lower.includes('p-demo') || lower.includes('wdemo-01') || lower.includes('cross-team delivery change')) {
    target.program_id = DEMO_PROGRAM_ID
    target.root_work_id = DEMO_ROOT_WORK_ID
    target.decision_type = 'Scope change'
    target.deliverable = 'Product Delivery Scope'
    return base as unknown as InterpretResult
  }
  const progMatch = /program\s*0*(\d+)|\bp0*(\d+)\b/i.exec(text)
  if (progMatch) {
    const num = parseInt(progMatch[1] ?? progMatch[2], 10)
    if (!Number.isNaN(num) && num >= 1 && num <= 12) {
      const pid = `P${String(num).padStart(3, '0')}`
      target.program_id = pid
      const g = getMockGraph(pid) as unknown as { nodes: Array<{ id: string; label: string }> }
      const matchedNode = g.nodes.find((n) => {
        const title = n.label.split(': ').slice(1).join(': ').toLowerCase()
        return title.split(/[\s&]+/).some((word) => word.length > 3 && lower.includes(word))
      })
      target.root_work_id = matchedNode?.id ?? g.nodes[0]?.id ?? target.root_work_id
      target.deliverable = matchedNode?.label.split(': ').slice(1).join(': ') ?? target.deliverable
    }
  }

  const typeMap: Array<[RegExp, InterpretResult['interpretation']['decision_type']]> = [
    [/budget\s*revision/i, 'Budget revision'],
    [/reschedule/i, 'Reschedule'],
    [/cancel/i, 'Cancel'],
    [/suspend/i, 'Suspend'],
    [/scope\s*change/i, 'Scope change'],
    [/reverse/i, 'Reverse'],
  ]
  for (const [re, dtype] of typeMap) {
    if (re.test(text)) {
      target.decision_type = dtype
      break
    }
  }

  return base as unknown as InterpretResult
}

const MOCK_DECISIONS_KEY = 'ripple_mock_decisions_v1'
const MOCK_NOTIFS_KEY = 'ripple_mock_notifs_v1'

function getStorage(): Storage | null {
  try {
    if (typeof localStorage !== 'undefined') return localStorage
  } catch { /* ignore */ }
  try {
    if (typeof sessionStorage !== 'undefined') return sessionStorage
  } catch { /* ignore */ }
  return null
}

function loadMockDecisions(): Map<string, Record<string, unknown>> {
  try {
    const store = getStorage()
    const raw = store?.getItem(MOCK_DECISIONS_KEY)
    if (raw) {
      const entries = JSON.parse(raw) as Array<[string, Record<string, unknown>]>
      return new Map(entries)
    }
  } catch { /* ignore */ }
  return new Map()
}

function saveMockDecisions(map: Map<string, Record<string, unknown>>) {
  try {
    getStorage()?.setItem(MOCK_DECISIONS_KEY, JSON.stringify([...map.entries()]))
  } catch { /* ignore */ }
}

function loadMockNotifs(): Array<Record<string, unknown>> {
  try {
    const raw = getStorage()?.getItem(MOCK_NOTIFS_KEY)
    if (raw) return JSON.parse(raw) as Array<Record<string, unknown>>
  } catch { /* ignore */ }
  return []
}

function saveMockNotifs(list: Array<Record<string, unknown>>) {
  try {
    getStorage()?.setItem(MOCK_NOTIFS_KEY, JSON.stringify(list))
  } catch { /* ignore */ }
}

const mockDecisionStore = loadMockDecisions()
const mockNotificationStore: Array<Record<string, unknown>> = loadMockNotifs()
let mockDraftSeq = mockDecisionStore.size + 1

function buildImpactAndNotifications(
  programId: string,
  rootWorkId: string,
  decisionId: string,
  decisionType: string,
  decisionText: string,
  visibility: string,
  viewerClearance: Clearance = 'Internal',
) {
  const rawGraph = getMockGraph(programId) as unknown as {
    nodes: Array<{ id: string; label: string; status: string; owner_id: string; team: string; visibility: string }>
    edges: Array<{ source: string; target: string }>
  }
  const nodeMap = new Map(rawGraph.nodes.map((n) => [n.id, n]))
  const adj = new Map<string, string[]>()
  for (const e of rawGraph.edges) {
    const arr = adj.get(e.source) ?? []
    arr.push(e.target)
    adj.set(e.source, arr)
  }

  const visited = new Map<string, { depth: number; via: string | null; path: string[] }>()
  if (rootWorkId && rootWorkId !== 'REDACTED' && nodeMap.has(rootWorkId)) {
    visited.set(rootWorkId, { depth: 0, via: null, path: [rootWorkId] })
    const queue = [rootWorkId]
    while (queue.length > 0) {
      const curr = queue.shift()!
      const meta = visited.get(curr)!
      for (const next of adj.get(curr) ?? []) {
        if (!visited.has(next) && nodeMap.has(next)) {
          visited.set(next, { depth: meta.depth + 1, via: curr, path: [...meta.path, next] })
          queue.push(next)
        }
      }
    }
  }

  const impacts = [...visited.entries()].map(([wid, meta]) => {
    const node = nodeMap.get(wid)!
    return {
      work_id: wid,
      depth: meta.depth,
      kind: meta.depth === 0 ? 'root' : meta.depth === 1 ? 'direct' : 'indirect',
      via_work_id: meta.via,
      path: meta.path,
      owner_id: node.owner_id,
      work_status: node.status,
      notify_owner: node.status !== 'Closed',
      reason: meta.depth === 0 ? 'root' : meta.path.join(' -> '),
    }
  })

  const excluded = impacts
    .filter((i) => !i.notify_owner)
    .map((i) => ({ work_id: i.work_id, reason: 'Work item is Closed (R3: owner not notified)' }))

  const employees = getMockEmployees()
  const byOwner = new Map<string, typeof impacts>()
  for (const item of impacts) {
    if (!item.notify_owner || !item.owner_id) continue
    if (programId === DEMO_PROGRAM_ID && !DEMO_WHITELIST_SET.has(item.owner_id)) continue
    const list = byOwner.get(item.owner_id) ?? []
    list.push(item)
    byOwner.set(item.owner_id, list)
  }

  const recipients = [...byOwner.keys()]
  const restrictedForViewer = viewerClearance === 'Internal' && visibility === 'Confidential'
  const notifications = recipients.map((recipientId, idx) => {
    const items = byOwner.get(recipientId)!
    const emp = employees.find((e) => e.employee_id === recipientId)
    const redacted = visibility === 'Confidential' && emp?.clearance !== 'Confidential'
    const nowIso = new Date().toISOString()
    return {
      notification_id: `N-${decisionId}-${idx + 1}`,
      idempotency_key: `${decisionId}:${recipientId}`,
      decision_id: decisionId,
      recipient_id: recipientId,
      kind: 'action',
      work_ids: items.map((i) => i.work_id),
      status: 'Pending',
      supersedes_id: null,
      created_at: nowIso,
      updated_at: nowIso,
      viewed_at: null,
      viewed_by: null,
      history: [`Notification created for ${items.map((i) => i.work_id).join(', ')}`],
      content: {
        redacted: redacted || restrictedForViewer,
        decision_type: redacted || restrictedForViewer ? null : decisionType,
        decision_text: redacted || restrictedForViewer ? null : decisionText,
        message: redacted || restrictedForViewer
          ? 'Confidential decision impacting your assigned work.'
          : `${decisionType} on ${programId} (${rootWorkId}): review ${items.map((i) => i.work_id).join(', ')}.`,
        your_items: items.map((i) => {
          const n = nodeMap.get(i.work_id)
          return {
            work_id: i.work_id,
            deliverable: n?.label.split(': ').slice(1).join(': ') || i.work_id,
            program_id: programId,
            due_date: '2026-10-15',
          }
        }),
      },
    }
  })

  return { impacts, excluded, recipients, notifications }
}

export function getMockCreateDecision(req?: Partial<CreateDecisionRequest>, deciderId = 'E012'): DecisionDetail {
  const base = deepClone(decisionDetailDraftCreatedFixture) as Record<string, unknown>
  const nextId = `D${String(mockDraftSeq++).padStart(3, '0')}`
  const now = new Date().toISOString()
  base.decision_id = nextId
  base.timestamp = now
  base.decider_id = deciderId || (base.decider_id as string)
  base.status = 'Draft'
  base.processed = false
  base.impacts = []
  base.impact = []
  base.notifications = []
  base.recipients = []
  base.excluded = []
  if (req) {
    if (req.text) base.decision_text = req.text
    if (req.visibility) base.visibility = req.visibility
    if (req.program_id) base.program_id = req.program_id
    if (req.root_work_id) base.root_work_id = req.root_work_id
    if (req.decision_type) base.decision_type = req.decision_type
    if (req.reverses_id !== undefined) base.reverses_id = req.reverses_id ?? null
  }
  mockDecisionStore.set(nextId, deepClone(base))
  saveMockDecisions(mockDecisionStore)
  return base as unknown as DecisionDetail
}

export function getMockApproveDecision(id: string, actorId = 'E012'): DecisionDetail {
  const existing = mockDecisionStore.get(id)
  if (!existing) {
    // Existing fixture decision (e.g. B008): return approved confidential fixture
    return deepClone(decisionDetailB008DeciderE030AfterReversal) as unknown as DecisionDetail
  }
  const updated = deepClone(existing)
  updated.status = 'Approved'
  updated.processed = true
  updated.note = null

  const progId = String(updated.program_id ?? 'P008')
  const rootId = String(updated.root_work_id ?? 'W080')
  const dType = String(updated.decision_type ?? 'Other')
  const dText = String(updated.decision_text ?? '')
  const vis = String(updated.visibility ?? 'Internal')

  const computed = buildImpactAndNotifications(progId, rootId, id, dType, dText, vis, vis as Clearance)
  updated.impacts = computed.impacts
  updated.excluded = computed.excluded
  updated.recipients = computed.recipients
  updated.notifications = computed.notifications

  // Push newly created notifications into mockNotificationStore so Notifications & My Tasks show them
  for (const notif of computed.notifications) {
    const idx = mockNotificationStore.findIndex((n) => n.notification_id === notif.notification_id)
    if (idx >= 0) mockNotificationStore[idx] = deepClone(notif)
    else mockNotificationStore.unshift(deepClone(notif))
  }

  const existingAudit = (updated.audit_events as Array<Record<string, unknown>> | undefined) ?? []
  updated.audit_events = [
    ...existingAudit,
    {
      decision_id: id,
      event: 'approved',
      actor: actorId || updated.decider_id,
      detail: { status: 'Approved', impacted: computed.impacts.length, recipients: computed.recipients.length },
      ts: new Date().toISOString(),
    },
  ]
  mockDecisionStore.set(id, deepClone(updated))
  saveMockDecisions(mockDecisionStore)
  saveMockNotifs(mockNotificationStore)
  return updated as unknown as DecisionDetail
}

export function deleteMockDecision(id: string): { ok: boolean; deleted: string } {
  mockDecisionStore.delete(id)
  for (let i = mockNotificationStore.length - 1; i >= 0; i--) {
    if (String(mockNotificationStore[i].decision_id ?? '') === id) {
      mockNotificationStore.splice(i, 1)
    }
  }
  if (mockDecisionStore.size === 0) {
    mockDraftSeq = 1
  }
  saveMockDecisions(mockDecisionStore)
  saveMockNotifs(mockNotificationStore)
  return { ok: true, deleted: id }
}

export function getMockDecisions(clearance: Clearance = 'Internal'): DecisionSummary[] {
  void clearance
  const base = deepClone(decisionsListAsE012Fixture) as unknown as DecisionSummary[]
  const baseIds = new Set(base.map((d) => d.decision_id))
  const extra: DecisionSummary[] = []
  for (const [id, raw] of mockDecisionStore.entries()) {
    const summary: DecisionSummary = {
      decision_id: String(raw.decision_id ?? id),
      timestamp: String(raw.timestamp ?? ''),
      program_id: String(raw.program_id ?? ''),
      decision_type: String(raw.decision_type ?? 'Other'),
      status: raw.status as DecisionSummary['status'],
      visibility: raw.visibility as DecisionSummary['visibility'],
      root_work_id: String(raw.root_work_id ?? ''),
      decider_id: String(raw.decider_id ?? ''),
      reverses_id: (raw.reverses_id as string | null) ?? null,
      processed: Boolean(raw.processed),
      text: String(raw.decision_text ?? raw.text ?? ''),
    }
    if (baseIds.has(id)) {
      const idx = base.findIndex((item) => item.decision_id === id)
      if (idx >= 0) base[idx] = summary
    } else {
      extra.push(summary)
    }
  }
  return [...extra.reverse(), ...base]
}

export function getMockDecision(id: string, clearance: Clearance = 'Internal'): DecisionDetail {
  const stored = mockDecisionStore.get(id)
  if (stored) {
    return deepClone(stored) as unknown as DecisionDetail
  }
  if (id === 'B010') {
    return deepClone(decisionDetailB010ReversalE030) as unknown as DecisionDetail
  }
  if (id === 'B008') {
    if (clearance === 'Confidential') {
      return deepClone(decisionDetailB008DeciderE030AfterReversal) as unknown as DecisionDetail
    }
    return deepClone(decisionDetailB008InternalViewerE012) as unknown as DecisionDetail
  }

  // Synthesize distinct, program-accurate DecisionDetail for any other decision ID
  const list = decisionsListAsE012Fixture as unknown as Array<Record<string, unknown>>
  const match = list.find((item) => item.decision_id === id)
  if (match) {
    const progId = String(match.program_id ?? 'P008')
    const rootId = String(match.root_work_id ?? 'W071')
    const vis = String(match.visibility ?? 'Internal')
    const restricted = clearance === 'Internal' && vis === 'Confidential'
    const rawGraph = getMockGraph(progId) as unknown as {
      nodes: Array<{ id: string; label: string; status: string; owner_id: string; team: string; visibility: string }>
      edges: Array<{ source: string; target: string }>
    }

    const nodeMap = new Map(rawGraph.nodes.map((n) => [n.id, n]))
    const adj = new Map<string, string[]>()
    for (const e of rawGraph.edges) {
      const arr = adj.get(e.source) ?? []
      arr.push(e.target)
      adj.set(e.source, arr)
    }

    const visited = new Map<string, { depth: number; via: string | null; path: string[] }>()
    if (rootId !== 'REDACTED' && nodeMap.has(rootId)) {
      visited.set(rootId, { depth: 0, via: null, path: [rootId] })
      const queue = [rootId]
      while (queue.length > 0) {
        const curr = queue.shift()!
        const meta = visited.get(curr)!
        for (const next of adj.get(curr) ?? []) {
          if (!visited.has(next) && nodeMap.has(next)) {
            visited.set(next, { depth: meta.depth + 1, via: curr, path: [...meta.path, next] })
            queue.push(next)
          }
        }
      }
    }

    const impacts = [...visited.entries()].map(([wid, meta]) => {
      const node = nodeMap.get(wid)!
      return {
        work_id: wid,
        depth: meta.depth,
        kind: meta.depth === 0 ? 'root' : meta.depth === 1 ? 'direct' : 'indirect',
        via_work_id: meta.via,
        path: meta.path,
        owner_id: node.owner_id,
        work_status: node.status,
        notify_owner: node.status !== 'Closed',
        reason: meta.depth === 0 ? 'root' : meta.path.join(' -> '),
      }
    })

    const recipients = [...new Set(impacts.filter((i) => i.notify_owner).map((i) => i.owner_id))]
    const notifications = impacts
      .filter((i) => i.notify_owner)
      .map((i, idx) => ({
        notification_id: `N-${id}-${idx + 1}`,
        decision_id: id,
        recipient_id: i.owner_id,
        kind: 'action',
        work_ids: [i.work_id],
        status: 'Pending',
        supersedes_id: null,
        content: {
          redacted: restricted,
          decision_type: restricted ? null : match.decision_type,
          decision_text: restricted ? null : match.decision_text,
          safe_context: restricted ? 'Confidential decision impacting your work item.' : null,
        },
      }))

    return {
      decision_id: id,
      timestamp: match.timestamp,
      program_id: progId,
      root_work_id: restricted ? 'REDACTED' : rootId,
      decider_id: restricted ? 'REDACTED' : match.decider_id,
      decision_type: restricted ? 'Other' : match.decision_type,
      status: match.status,
      visibility: vis,
      reverses_id: match.reverses_id ?? null,
      decision_text: restricted ? 'Confidential decision' : match.decision_text,
      processed: match.status !== 'Draft',
      impacts,
      excluded: [],
      recipients,
      notifications,
      reverses: match.reverses_id ?? null,
      reversed_by: null,
      review_items: [],
      note: null,
      audit_events: [],
    } as unknown as DecisionDetail
  }

  if (clearance === 'Confidential') {
    return deepClone(decisionDetailB008DeciderE030AfterReversal) as unknown as DecisionDetail
  }
  return deepClone(decisionDetailB008InternalViewerE012) as unknown as DecisionDetail
}

export function getMockPreviewDecision(id?: string, clearance: Clearance = 'Internal'): DecisionDetail {
  if (id) {
    const stored = mockDecisionStore.get(id)
    if (stored) {
      const progId = String(stored.program_id ?? 'P008')
      const rootId = String(stored.root_work_id ?? 'W080')
      const dType = String(stored.decision_type ?? 'Other')
      const dText = String(stored.decision_text ?? '')
      const vis = String(stored.visibility ?? 'Internal')
      const computed = buildImpactAndNotifications(progId, rootId, id, dType, dText, vis, clearance)
      return {
        ...deepClone(stored),
        impacts: computed.impacts,
        excluded: computed.excluded,
        recipients: computed.recipients,
        notifications: computed.notifications,
        note: null,
      } as unknown as DecisionDetail
    }
  }
  return deepClone(decisionPreviewDraftFixture) as unknown as DecisionDetail
}

export function getMockExplain(): ExplainResponse {
  return deepClone(explainResponseFixture) as unknown as ExplainResponse
}

const PROGRAM_NODE_SPECS: Array<{ suffix: string; team: string; owner: string; status?: 'Open' | 'Closed' }> = [
  { suffix: 'Scope & Spec', team: 'Product', owner: 'E002' },
  { suffix: 'Core Architecture', team: 'Engineering', owner: 'E005' },
  { suffix: 'API Integration', team: 'Engineering', owner: 'E006' },
  { suffix: 'Launch Assets', team: 'Marketing', owner: 'E012' },
  { suffix: 'Sales Enablement', team: 'Sales', owner: 'E015' },
  { suffix: 'Support Playbook', team: 'Support', owner: 'E017', status: 'Closed' },
  { suffix: 'Compliance Review', team: 'Legal', owner: 'E023' },
  { suffix: 'Release Signoff', team: 'Operations', owner: 'E027' },
  { suffix: 'Budget Gate', team: 'Finance', owner: 'E020', status: 'Closed' },
  { suffix: 'Security Audit', team: 'Security', owner: 'E030' },
]

export function getMockGraph(programId = 'P008'): ProgramGraph {
  if (programId === DEMO_PROGRAM_ID) {
    return {
      program_id: DEMO_PROGRAM_ID,
      nodes: DEMO_WORK_ITEMS.map((item) => ({ ...item, impact_kind: null })),
      edges: DEMO_EDGES,
    } as unknown as ProgramGraph
  }
  if (programId === 'P008') {
    return deepClone(graphP008AsE012Fixture) as unknown as ProgramGraph
  }

  const match = /^P(\d+)$/i.exec(programId)
  const progNum = match ? Math.max(1, parseInt(match[1], 10)) : 1
  const base = (progNum - 1) * 10
  const wid = (offset: number) => `W${String(base + offset).padStart(3, '0')}`

  const nodes = PROGRAM_NODE_SPECS.map((spec, idx) => {
    const id = wid(idx + 1)
    return {
      id,
      label: `${id}: ${spec.suffix}`,
      status: spec.status ?? 'Open',
      owner_id: spec.owner,
      team: spec.team,
      visibility: idx === 9 ? 'Confidential' : 'Internal',
      impact_kind: null,
    }
  })

  // Distinct DAG topologies per program modulo 4 so every program looks visibly different
  const pattern = progNum % 4
  let edgePairs: Array<[number, number]>
  if (pattern === 1) {
    // Diamond + dual-tail fan-out (e.g. P001, P005, P009)
    edgePairs = [
      [1, 2], [2, 3], [2, 7], [3, 4], [7, 8],
      [4, 5], [4, 6], [8, 5], [9, 7], [10, 8],
    ]
  } else if (pattern === 2) {
    // Wide fan-out from root W_1 / W_2 (e.g. P002, P006, P010)
    edgePairs = [
      [1, 2], [1, 3], [1, 4], [2, 5], [3, 6],
      [4, 7], [5, 8], [6, 8], [7, 9], [10, 9],
    ]
  } else if (pattern === 3) {
    // Two parallel tracks converging into release (e.g. P003, P007, P011)
    edgePairs = [
      [1, 2], [2, 4], [4, 6], [9, 7], [7, 8],
      [8, 6], [10, 3], [3, 5], [5, 8],
    ]
  } else {
    // Multi-stage cascade (e.g. P004, P012)
    edgePairs = [
      [1, 3], [3, 4], [4, 5], [4, 6], [2, 3],
      [7, 8], [8, 5], [9, 10], [10, 8],
    ]
  }

  const edges = edgePairs.map(([s, t]) => ({
    source: wid(s),
    target: wid(t),
    relationship: 'requires',
  }))

  return {
    program_id: programId,
    nodes,
    edges,
  } as unknown as ProgramGraph
}

export function getMockNotifications(mine: boolean = true, currentUserId?: string): Notification[] {
  const base = (
    mine
      ? deepClone(notificationsMineE012Fixture)
      : deepClone(notificationsB008BeforeReversalFixture)
  ) as unknown as Notification[]

  const created = (deepClone(mockNotificationStore) as unknown as Notification[]).filter((n) =>
    mine && currentUserId ? n.recipient_id === currentUserId : true,
  )
  return [...created, ...base]
}

function syncNotifIntoDecisionStore(notif: Record<string, unknown>) {
  const decId = String(notif.decision_id ?? '')
  const dec = mockDecisionStore.get(decId)
  if (!dec || !Array.isArray(dec.notifications)) return
  const arr = dec.notifications as Array<Record<string, unknown>>
  const idx = arr.findIndex((n) => n.notification_id === notif.notification_id)
  if (idx >= 0) {
    arr[idx] = deepClone(notif)
    mockDecisionStore.set(decId, dec)
    saveMockDecisions(mockDecisionStore)
  }
}

export function getMockMarkViewed(id: string, viewerId?: string): Notification {
  const idx = mockNotificationStore.findIndex((n) => n.notification_id === id)
  if (idx >= 0) {
    if (!mockNotificationStore[idx].viewed_at) {
      const nowIso = new Date().toISOString()
      mockNotificationStore[idx].viewed_at = nowIso
      mockNotificationStore[idx].viewed_by = viewerId || String(mockNotificationStore[idx].recipient_id ?? '')
      mockNotificationStore[idx].updated_at = nowIso
      const hist = Array.isArray(mockNotificationStore[idx].history)
        ? [...(mockNotificationStore[idx].history as string[])]
        : []
      hist.push(`Viewed by ${mockNotificationStore[idx].viewed_by}`)
      mockNotificationStore[idx].history = hist
      saveMockNotifs(mockNotificationStore)
      syncNotifIntoDecisionStore(mockNotificationStore[idx])
    }
    return deepClone(mockNotificationStore[idx]) as unknown as Notification
  }
  const fallback = deepClone(notificationTransitionResponseFixture) as unknown as Notification
  fallback.notification_id = id
  fallback.viewed_at = new Date().toISOString()
  fallback.viewed_by = viewerId ?? fallback.recipient_id
  return fallback
}

export function getMockTransition(id?: string, toStatus?: string): Notification {
  if (id && toStatus) {
    const idx = mockNotificationStore.findIndex((n) => n.notification_id === id)
    if (idx >= 0) {
      const prev = String(mockNotificationStore[idx].status ?? 'Pending')
      const nowIso = new Date().toISOString()
      mockNotificationStore[idx].status = toStatus
      mockNotificationStore[idx].updated_at = nowIso
      const hist = Array.isArray(mockNotificationStore[idx].history)
        ? [...(mockNotificationStore[idx].history as string[])]
        : []
      hist.push(`Status changed from ${prev} to ${toStatus}`)
      mockNotificationStore[idx].history = hist
      saveMockNotifs(mockNotificationStore)
      syncNotifIntoDecisionStore(mockNotificationStore[idx])
      return deepClone(mockNotificationStore[idx]) as unknown as Notification
    }
  }
  return deepClone(notificationTransitionResponseFixture) as unknown as Notification
}

export function getMockAudit(clearance: Clearance = 'Internal'): AuditEvent[] {
  if (clearance === 'Confidential') {
    return deepClone(auditB008B010AsDeciderFixture) as unknown as AuditEvent[]
  }
  return deepClone(auditB008B010AsE012Fixture) as unknown as AuditEvent[]
}

export function getMockBenchmark(): BenchmarkResult {
  return deepClone(benchmarkHoldoutExampleFixture) as unknown as BenchmarkResult
}

export function getMockError(code: string): { status: number; body: unknown } {
  switch (code) {
    case 'forbidden':
      return { status: 403, body: errorForbiddenFixture }
    case 'invalid_transition':
      return { status: 409, body: errorInvalidTransitionFixture }
    case 'needs_clarification':
      return { status: 422, body: errorNeedsClarificationFixture }
    default:
      return {
        status: 400,
        body: { error: { code, message: `Mock error triggered for code: ${code}`, details: {} } },
      }
  }
}
