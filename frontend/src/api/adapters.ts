import type {
  OrgSummary,
  DashboardCounts,
  DecisionSummary,
  DecisionDetail,
  ImpactItem,
  Notification,
  AuditEvent,
  ProgramGraph,
  InterpretResult,
  ExplainResponse,
  BenchmarkResult,
  Clearance,
  ExcludedItem,
  ReviewItem,
} from '@/types'

// Type guards to detect live vs fixture shapes
function isLiveDecisionDetail(obj: unknown): obj is LiveDecisionDetail {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'text' in obj &&
    'insights' in obj &&
    'excluded' in obj &&
    'recipients' in obj
  )
}

function isLiveDecisionSummary(obj: unknown): obj is LiveDecisionSummary {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'text' in obj
  )
}

function isLiveDashboardCounts(obj: unknown): obj is LiveDashboardCounts {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'decisions_total' in obj &&
    'actions_pending' in obj
  )
}

// Live backend shapes (extended)
interface LiveDecisionDetail {
  decision_id: string
  timestamp: string
  program_id: string
  root_work_id: string | 'REDACTED'
  decider_id: string | 'REDACTED'
  decision_type: string
  status: string
  visibility: string
  reverses_id: string | null
  decision_text: string
  text: string
  processed?: boolean
  impacts: ImpactItem[]
  notifications: Notification[]
  audit_events: AuditEvent[]
  note: string | null
  recipients: string[]
  reverses: string | null
  reversed_by: string | null
  excluded: ExcludedItem[]
  review_items: ReviewItem[]
  insights: LiveInsights | null
}

interface LiveInsights {
  priority: {
    label: string
    items: LivePriorityItem[]
    teams: LivePriorityTeam[]
  }
  efficiency: {
    notified: number
    total: number
    avoided: number
    noise_reduction_pct: number
  }
  actions: Record<string, LiveActionItem[]>
  acknowledgements: unknown | null
}

interface LivePriorityItem {
  work_id: string
  team: string
  owner_id: string
  deliverable: string
  score: number
  depth: number
  days_to_due: number | null
  blocks: number
  max_slip_days: number | null
  notify_owner: boolean
  why: string
}

interface LivePriorityTeam {
  team: string
  score: number
  band: string
  items: LivePriorityItem[]
  why: string
}

interface LiveActionItem {
  work_id: string
  text: string
  level: number
  default_used: boolean
  table_hash: string
}

interface LiveDecisionSummary {
  decision_id: string
  timestamp: string
  program_id: string
  root_work_id: string | 'REDACTED'
  decider_id: string | 'REDACTED'
  decision_type: string
  status: string
  visibility: string
  reverses_id: string | null
  decision_text: string
  text: string
  processed?: boolean
}

interface LiveDashboardCounts {
  decisions_total: number
  decisions_approved: number
  decisions_draft: number
  actions_pending: number
  actions_acknowledged: number
  actions_in_progress: number
  actions_completed: number
  actions_withdrawn: number
  review_required: number
}

// Adapter functions
export function toDashboard(live: unknown, _fixture?: unknown): DashboardCounts {
  if (isLiveDashboardCounts(live)) {
    return {
      decisions_total: live.decisions_total,
      decisions_by_status: {
        Draft: live.decisions_draft,
        Approved: live.decisions_approved,
      },
      actions_by_status: {
        Pending: live.actions_pending,
        Acknowledged: live.actions_acknowledged,
        InProgress: live.actions_in_progress,
        Completed: live.actions_completed,
        Withdrawn: live.actions_withdrawn,
        ReviewRequired: live.review_required,
      },
      review_open: live.review_required,
      drafts_held: live.decisions_draft,
    }
  }
  // Fallback for fixture shape
  return live as DashboardCounts
}

export function toDecisionSummary(live: unknown, clearance: Clearance): DecisionSummary {
  if (isLiveDecisionSummary(live)) {
    const isRedacted = clearance === 'Internal' && live.visibility === 'Confidential'
    return {
      decision_id: live.decision_id,
      timestamp: live.timestamp,
      program_id: live.program_id,
      root_work_id: isRedacted ? 'REDACTED' : live.root_work_id,
      decider_id: isRedacted ? 'REDACTED' : live.decider_id,
      decision_type: isRedacted ? 'Other' : live.decision_type,
      status: live.status as DecisionSummary['status'],
      visibility: live.visibility as DecisionSummary['visibility'],
      reverses_id: live.reverses_id,
      text: isRedacted ? 'Confidential decision' : live.text,
      processed: live.processed !== undefined ? Boolean(live.processed) : (live.status === 'Draft' ? false : true),
    }
  }
  if (typeof live === 'object' && live !== null && 'decision_id' in live) {
    const raw = live as Record<string, unknown>
    const visibility = raw.visibility as DecisionSummary['visibility']
    const restricted = clearance === 'Internal' && visibility === 'Confidential'
    return {
      decision_id: String(raw.decision_id),
      timestamp: String(raw.timestamp ?? ''),
      program_id: String(raw.program_id ?? ''),
      decision_type: restricted ? 'Other' : String(raw.decision_type ?? 'Other'),
      status: raw.status as DecisionSummary['status'],
      visibility,
      root_work_id: restricted && raw.root_work_id !== 'REDACTED' ? 'REDACTED' : String(raw.root_work_id ?? ''),
      decider_id: restricted && raw.decider_id !== 'REDACTED' ? 'REDACTED' : String(raw.decider_id ?? ''),
      reverses_id: (raw.reverses_id as string | null) ?? null,
      processed: raw.processed !== undefined ? Boolean(raw.processed) : (raw.status === 'Draft' ? false : true),
      text: restricted ? 'Confidential decision' : String(raw.text ?? raw.decision_text ?? ''),
    }
  }
  return live as DecisionSummary
}

export function toDecisionDetail(live: unknown, clearance: Clearance): DecisionDetail {
  if (isLiveDecisionDetail(live)) {
    const isRedacted = clearance === 'Internal' && live.visibility === 'Confidential'
    const impacts = Array.isArray(live.impacts) ? live.impacts : []
    const isProcessed = live.processed !== undefined
      ? Boolean(live.processed)
      : (live.status === 'Draft' ? false : (impacts.length > 0 || live.status === 'Approved' || live.status === 'Reversed'))
    return {
      decision: {
        decision_id: live.decision_id,
        timestamp: live.timestamp,
        program_id: live.program_id,
        root_work_id: isRedacted && live.root_work_id !== 'REDACTED' ? 'REDACTED' : live.root_work_id,
        decider_id: isRedacted && live.decider_id !== 'REDACTED' ? 'REDACTED' : live.decider_id,
        decision_type: isRedacted ? 'Other' : (live.decision_type as DecisionDetail['decision']['decision_type']),
        status: live.status as DecisionDetail['decision']['status'],
        visibility: live.visibility as DecisionDetail['decision']['visibility'],
        reverses_id: live.reverses_id,
        decision_text: isRedacted ? 'Confidential decision' : live.decision_text,
        processed: isProcessed,
      },
      impact: isRedacted && live.root_work_id !== 'REDACTED' ? [] : impacts,
      excluded: isRedacted && live.root_work_id !== 'REDACTED' ? [] : (live.excluded ?? []),
      recipients: isRedacted && live.root_work_id !== 'REDACTED' ? [] : (live.recipients ?? []),
      notifications: isRedacted && live.root_work_id !== 'REDACTED' ? [] : (live.notifications ?? []),
      reverses: live.reverses,
      reversed_by: live.reversed_by,
      review_items: isRedacted && live.root_work_id !== 'REDACTED' ? [] : (live.review_items ?? []),
      note: live.note ?? (isRedacted ? 'Restricted view: confidential decision' : null),
      audit_events: live.audit_events ?? [],
    }
  }
  if (typeof live === 'object' && live !== null && 'decision' in live) return live as DecisionDetail
  if (typeof live === 'object' && live !== null && 'decision_id' in live) {
    const raw = live as Record<string, unknown>
    const visibility = raw.visibility as DecisionDetail['decision']['visibility']
    const restricted = clearance === 'Internal' && visibility === 'Confidential'
    const impacts = (raw.impacts as ImpactItem[] | undefined) ?? []
    const notifications = (raw.notifications as Notification[] | undefined) ?? []
    const isProcessed = raw.processed !== undefined
      ? Boolean(raw.processed)
      : (raw.status === 'Draft' ? false : (impacts.length > 0 || raw.status === 'Approved' || raw.status === 'Reversed'))
    return {
      decision: {
        decision_id: String(raw.decision_id),
        timestamp: String(raw.timestamp ?? ''),
        program_id: String(raw.program_id ?? ''),
        root_work_id: restricted && raw.root_work_id !== 'REDACTED' ? 'REDACTED' : String(raw.root_work_id ?? ''),
        decider_id: restricted && raw.decider_id !== 'REDACTED' ? 'REDACTED' : String(raw.decider_id ?? ''),
        decision_type: (restricted ? 'Other' : raw.decision_type) as DecisionDetail['decision']['decision_type'],
        status: raw.status as DecisionDetail['decision']['status'],
        visibility,
        reverses_id: (raw.reverses_id as string | null) ?? null,
        decision_text: restricted ? 'Confidential decision' : String(raw.decision_text ?? raw.text ?? ''),
        processed: isProcessed,
      },
      impact: restricted && raw.root_work_id !== 'REDACTED' ? [] : impacts,
      excluded: restricted && raw.root_work_id !== 'REDACTED' ? [] : ((raw.excluded as ExcludedItem[] | undefined) ?? []),
      recipients: restricted && raw.root_work_id !== 'REDACTED' ? [] : ((raw.recipients as string[] | undefined) ?? [...new Set(notifications.map((item) => item.recipient_id))]),
      notifications: restricted && raw.root_work_id !== 'REDACTED' ? [] : notifications,
      reverses: (raw.reverses as string | null) ?? null,
      reversed_by: (raw.reversed_by as string | null) ?? null,
      review_items: restricted && raw.root_work_id !== 'REDACTED' ? [] : ((raw.review_items as ReviewItem[] | undefined) ?? []),
      note: (raw.note as string | null) ?? (restricted ? 'Restricted view: confidential decision' : null),
      audit_events: (raw.audit_events as AuditEvent[] | undefined) ?? [],
    }
  }
  return live as DecisionDetail
}

export function toOrgSummary(live: unknown): OrgSummary {
  if (typeof live === 'object' && live !== null && 'employees' in live) return live as OrgSummary
  const raw = live as Record<string, unknown>
  const programs = Array.isArray(raw.programs) ? raw.programs.map((program) =>
    typeof program === 'string' ? { program_id: program } : program as OrgSummary['programs'][number]
  ) : []
  return {
    employees: Number(raw.total_employees ?? 0),
    work_items: Number(raw.total_work_items ?? 0),
    dependencies: Number(raw.total_dependencies ?? 0),
    decisions: Number(raw.total_decisions ?? 0),
    teams: Array.isArray(raw.teams) ? raw.teams as string[] : [],
    programs,
  }
}

export function toNotification(live: unknown): Notification {
  return live as Notification
}

export function toAuditEvent(live: unknown): AuditEvent {
  return live as AuditEvent
}

export function toGraph(live: unknown): ProgramGraph {
  const raw = live as Record<string, unknown>
  const nodes = Array.isArray(raw.nodes) ? raw.nodes as Record<string, unknown>[] : []
  const edges = Array.isArray(raw.edges) ? raw.edges as Record<string, unknown>[] : []
  return {
    program_id: String(raw.program_id ?? ''),
    nodes: nodes.map((node) => {
      const restricted = node.restricted === true
      const id = String(node.work_id ?? node.id ?? '')
      const label = String(node.deliverable ?? node.label ?? '')
      return {
        work_id: id,
        deliverable: restricted ? null : label.includes(': ') ? label.slice(label.indexOf(': ') + 2) : label || null,
        owner_id: restricted ? null : (node.owner_id as string | null) ?? null,
        team: restricted ? null : (node.team as string | null) ?? null,
        status: node.status === 'Closed' ? 'Closed' : 'Open',
        due_date: restricted ? null : (node.due_date as string | null) ?? null,
        visibility: node.visibility === 'Confidential' ? 'Confidential' : 'Internal',
        restricted,
      }
    }),
    edges: edges.map((edge) => ({ source: String(edge.source ?? ''), target: String(edge.target ?? '') })),
  }
}

export function toInterpretResult(live: unknown): InterpretResult {
  if (typeof live === 'object' && live !== null && 'interpretation' in live) return live as InterpretResult
  const raw = live as Record<string, unknown>
  return {
    status: Array.isArray(raw.missing) && raw.missing.length > 0 ? 'needs_clarification' : 'ok',
    interpretation: {
      decision_type: raw.decision_type as InterpretResult['interpretation']['decision_type'],
      program_id: (raw.program_id as string | null) ?? null,
      root_work_id: (raw.root_work_id as string | null) ?? null,
      deliverable: (raw.deliverable as string | null) ?? null,
      reverses_id: (raw.reverses_id as string | null) ?? null,
      instruction: (raw.instruction as string | null) ?? null,
      visibility: (raw.confidentiality_hint as Clearance | null) ?? null,
      missing: Array.isArray(raw.missing) ? raw.missing as string[] : [],
      confidence: Number(raw.confidence ?? 0),
      source: raw.source === 'structured' || raw.source === 'template' || raw.source === 'llm' ? raw.source : undefined,
    },
    questions: [],
  }
}

export function toExplain(live: unknown): ExplainResponse {
  if (typeof live === 'object' && live !== null && 'text' in live) return live as ExplainResponse
  const raw = live as Record<string, unknown>
  return {
    text: String(raw.summary ?? ''),
    source: raw.source === 'llm' || raw.source === 'template' ? raw.source : undefined,
    decision_id: typeof raw.decision_id === 'string' ? raw.decision_id : undefined,
    affected_items_count: typeof raw.affected_items_count === 'number' ? raw.affected_items_count : undefined,
    recipients_count: typeof raw.recipients_count === 'number' ? raw.recipients_count : undefined,
    reasons: Array.isArray(raw.reasons) ? raw.reasons as string[] : undefined,
  }
}

export function toBenchmark(live: unknown): BenchmarkResult {
  return live as BenchmarkResult
}
