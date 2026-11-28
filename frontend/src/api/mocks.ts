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
} from '@/types'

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
 * importWorkbook            | import_report.json + synthetic ok/counts
 * replay                    | synthetic { processed: 54, held_drafts: 6 }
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
  return deepClone(orgSummaryFixture) as unknown as OrgSummary
}

export function getMockDashboard(): DashboardCounts {
  return deepClone(dashboardFixture) as unknown as DashboardCounts
}

export function getMockImportReport(): { ok: boolean; counts: Record<string, number>; issues: Issue[] } {
  return {
    ok: true,
    counts: {
      employees: 30,
      work_items: 120,
      dependencies: 132,
      decisions: 60,
    },
    issues: deepClone(importReportFixture) as unknown as Issue[],
  }
}

export function getMockReplay(): { processed: number; held_drafts: number } {
  return { processed: 54, held_drafts: 6 }
}

export function getMockInterpret(text?: string): InterpretResult {
  if (text && (text.toLowerCase().includes('push it by a week') || text.toLowerCase().includes('push it') || text.toLowerCase().includes('unclear'))) {
    return deepClone(interpretNeedsClarificationFixture) as unknown as InterpretResult
  }
  return deepClone(interpretOkFixture) as unknown as InterpretResult
}

export function getMockCreateDecision(req?: any): DecisionDetail {
  const base = deepClone(decisionDetailDraftCreatedFixture) as unknown as DecisionDetail
  if (req) {
    if (req.text) base.decision.decision_text = req.text
    if (req.visibility) base.decision.visibility = req.visibility
    if (req.program_id) base.decision.program_id = req.program_id
    if (req.root_work_id) base.decision.root_work_id = req.root_work_id
    if (req.decision_type) base.decision.decision_type = req.decision_type
    if (req.reverses_id) base.decision.reverses_id = req.reverses_id
  }
  return base
}

export function getMockDecisions(clearance: Clearance = 'Internal'): DecisionSummary[] {
  const list = deepClone(decisionsListAsE012Fixture) as unknown as DecisionSummary[]
  if (clearance === 'Confidential') {
    return list.map((d) => {
      // Un-redact if viewer has confidential clearance
      if (d.text === 'Confidential decision') {
        return {
          ...d,
          text: `${d.decision_type}: Deliverable for ${d.program_id}; confidential parameters applied.`,
          decider_id: 'E030',
          root_work_id: 'W071',
        }
      }
      return d
    })
  }
  return list
}

export function getMockDecision(id: string, clearance: Clearance = 'Internal'): DecisionDetail {
  if (id === 'B010') {
    return deepClone(decisionDetailB010ReversalE030) as unknown as DecisionDetail
  }
  if (clearance === 'Confidential') {
    return deepClone(decisionDetailB008DeciderE030AfterReversal) as unknown as DecisionDetail
  }
  return deepClone(decisionDetailB008InternalViewerE012) as unknown as DecisionDetail
}

export function getMockPreviewDecision(): DecisionDetail {
  return deepClone(decisionPreviewDraftFixture) as unknown as DecisionDetail
}

export function getMockExplain(): ExplainResponse {
  return deepClone(explainResponseFixture) as unknown as ExplainResponse
}

export function getMockGraph(): ProgramGraph {
  return deepClone(graphP008AsE012Fixture) as unknown as ProgramGraph
}

export function getMockNotifications(mine: boolean = true): Notification[] {
  if (!mine) {
    return deepClone(notificationsB008BeforeReversalFixture) as unknown as Notification[]
  }
  return deepClone(notificationsMineE012Fixture) as unknown as Notification[]
}

export function getMockTransition(): Notification {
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
