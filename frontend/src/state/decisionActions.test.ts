import { describe, expect, it, vi } from 'vitest'
import type { DecisionSummary, Notification as RippleNotification } from '@/types'
import { deriveSession } from '@/lib/roles'
import { decisionActions, explainError, fetchReviewQueueItems, reviewableDecisions, reviewQueueItems } from './actions'
import { ApiError } from '@/api/client'

const decision = (status: DecisionSummary['status'], processed: boolean, decider = 'E001', visibility: 'Internal' | 'Confidential' = 'Internal'): DecisionSummary => ({
  decision_id: 'D1', timestamp: '2026-01-01', program_id: 'P1', decision_type: 'Suspend', status,
  visibility, root_work_id: 'W1', decider_id: decider, reverses_id: null, processed, text: 'Text',
})
const employees = [
  { employee_id: 'E001', role: 'Associate', team: 'A', manager_id: 'E002', clearance: 'Internal' as const },
  { employee_id: 'E002', role: 'Manager', team: 'A', manager_id: null, clearance: 'Internal' as const },
  { employee_id: 'E003', role: 'Associate', team: 'B', manager_id: null, clearance: 'Internal' as const },
  { employee_id: 'E004', role: 'Manager', team: 'C', manager_id: null, clearance: 'Confidential' as const },
]

describe('decisionActions', () => {
  it.each([
    ['Draft', false, 'E001', 'E001', 'Internal', { preview: true, approve: true, process: false, reverse: false, revise: false }],
    ['Draft', false, 'E002', 'E001', 'Internal', { preview: true, approve: true, process: false, reverse: false, revise: false }],
    ['Draft', false, 'E003', 'E001', 'Internal', { preview: true, approve: false, process: false, reverse: false, revise: false }],
    ['Approved', false, 'E002', 'E001', 'Internal', { preview: false, approve: false, process: true, reverse: false, revise: false }],
    ['Approved', true, 'E001', 'E001', 'Internal', { preview: false, approve: false, process: false, reverse: true, revise: false }],
    ['Reversed', true, 'E002', 'E001', 'Internal', { preview: false, approve: false, process: false, reverse: false, revise: false }],
    ['Draft', false, 'E004', 'E001', 'Confidential', { preview: true, approve: false, process: false, reverse: false, revise: false }],
  ] as const)('%s / processed=%s / viewer=%s', (status, processed, viewerId, decider, visibility, expected) => {
    const session = deriveSession(employees.find((e) => e.employee_id === viewerId)!, employees)
    expect(decisionActions(decision(status, processed, decider, visibility), session)).toEqual(expected)
  })
})

describe('explainError', () => {
  it('maps permission, state, validation, clarification, and unavailable errors', () => {
    expect(explainError(new ApiError(403, 'forbidden', 'forbidden'))).toContain('decider')
    expect(explainError(new ApiError(409, 'conflict', 'conflict'))).toContain('right state')
    expect(explainError(new ApiError(422, 'needs_clarification', 'missing'))).toContain('clarification')
    expect(explainError(new ApiError(422, 'validation_error', 'invalid', { root_work_id: 'Unknown' }))).toContain('Unknown')
    expect(explainError(new ApiError(501, 'not_implemented', 'unavailable'))).toContain('not available')
    expect(explainError(new ApiError(0, 'network_error', 'offline'))).toContain('connection')
  })
})

describe('reviewQueueItems', () => {
  it('keeps only ReviewRequired notifications for decisions the viewer can resolve', () => {
    const session = deriveSession(employees[1], employees)
    const targets = [decision('Approved', true, 'E001'), decision('Draft', false, 'E001'), decision('Reversed', true, 'E003')]
    expect(reviewableDecisions(targets, session).map((item) => item.decision_id)).toEqual(['D1'])
    expect(reviewQueueItems([
      { notification_id: 'N1', status: 'ReviewRequired' },
      { notification_id: 'N2', status: 'Pending' },
    ] as never[]).map((item) => item.notification_id)).toEqual(['N1'])
  })

  it('fetches review notifications for every eligible decision, including beyond the first 50', async () => {
    const session = deriveSession(employees[1], employees)
    const decisions = Array.from({ length: 55 }, (_, index) => ({ ...decision('Approved', true, 'E001'), decision_id: `D${index}` }))
    const listByDecision = vi.fn(async (decisionId: string) => [{ notification_id: `N${decisionId}`, decision_id: decisionId, status: 'ReviewRequired' } as unknown as RippleNotification])

    const items = await fetchReviewQueueItems(decisions, session, listByDecision)

    expect(listByDecision).toHaveBeenCalledTimes(55)
    expect(items).toHaveLength(55)
  })
})
