import { describe, expect, it } from 'vitest'
import employees from '@fixtures/employees.json'
import dashboard from '@fixtures/dashboard.json'
import decisions from '@fixtures/decisions_list_as_E012.json'
import draft from '@fixtures/decision_detail_draft_created.json'
import internalDetail from '@fixtures/decision_detail_B008_internal_viewer_E012.json'
import interpret from '@fixtures/interpret_ok.json'
import explain from '@fixtures/explain_response.json'
import { toDashboard, toDecisionDetail, toDecisionSummary, toExplain, toGraph, toInterpretResult, toOrgSummary } from './adapters'
import org from '@fixtures/org_summary.json'
import capturedDashboard from './__captured__/dashboard.json'
import capturedGraph from './__captured__/graph_as_internal.json'

describe('API adapters normalize fixture and backend view models', () => {
  it('maps the flat dashboard response without inventing extra statuses', () => {
    const result = toDashboard(dashboard)
    expect(result.decisions_by_status).toEqual({ Draft: 6, Approved: 54 })
    expect(result.actions_by_status.Pending).toBe(202)
    expect(result.actions_by_status.Withdrawn).toBe(19)
  })

  it('accepts a captured live dashboard envelope', () => {
    const result = toDashboard(capturedDashboard.body)
    expect(result.decisions_by_status).toBeDefined()
    expect(result.actions_by_status).toBeDefined()
  })

  it('normalizes a decision summary from fixture fields', () => {
    const result = toDecisionSummary(decisions[0], 'Internal')
    expect(result.text).toBe(decisions[0].decision_text)
    expect(result.processed).toBe(true)
  })

  it('normalizes a flat draft detail into the nested view model', () => {
    const result = toDecisionDetail(draft, 'Confidential')
    expect(result.decision.decision_id).toBe('D001')
    expect(result.decision.decision_text).toBe(draft.decision_text)
    expect(result.impact).toEqual(draft.impacts)
  })

  it('keeps a restricted detail redacted for internal viewers', () => {
    const result = toDecisionDetail(internalDetail, 'Internal')
    expect(result.decision.decision_text).toBe('Confidential decision')
    expect(result.decision.decider_id).toBe('REDACTED')
    expect(result.decision.root_work_id).toBe('REDACTED')
    expect(result.impact).toEqual([])
  })

  it('normalizes interpreter and explanation fixture shapes', () => {
    expect(toInterpretResult(interpret).interpretation.program_id).toBe('P008')
    expect(toExplain(explain).text).toBe(explain.summary)
  })

  it('normalizes captured graph node ids and edges', () => {
    const result = toGraph(capturedGraph.body)
    expect(result.nodes[0]).toMatchObject({ work_id: 'W001', deliverable: 'Scope', status: 'Open' })
    expect(result.edges[0]).toMatchObject({ source: 'W001', target: 'W002' })
  })

  it('preserves the employee and org fixture shapes', () => {
    expect(toOrgSummary(org).employees).toBe(employees.length)
    expect(toOrgSummary(org).programs[0].program_id).toBe('P001')
  })
})
