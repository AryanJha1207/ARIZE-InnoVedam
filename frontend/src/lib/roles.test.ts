import { describe, expect, it } from 'vitest'
import type { DecisionSummary, Employee, Notification } from '@/types'
import { adminRedirectTarget, allowedTransitions, authRedirectTarget, canActOnDecision, canResolve, canSeeAdmin, canTransition, deriveSession } from './roles'

const employees: Employee[] = [
  { employee_id: 'E001', team: 'Leadership', role: 'Manager', manager_id: null, clearance: 'Confidential' },
  { employee_id: 'E002', team: 'Delivery', role: 'Manager', manager_id: 'E001', clearance: 'Internal' },
  { employee_id: 'E003', team: 'Delivery', role: 'Associate', manager_id: 'E002', clearance: 'Internal' },
  { employee_id: 'E004', team: 'Design', role: 'Specialist', manager_id: 'E001', clearance: 'Internal' },
]

const decision = (decider_id: string, visibility: 'Internal' | 'Confidential' = 'Internal'): DecisionSummary => ({
  decision_id: 'B001', timestamp: '', program_id: 'P001', decision_type: 'Suspend', status: 'Approved',
  visibility, root_work_id: 'W001', decider_id, reverses_id: null, processed: true, text: 'Example',
})

const notification = (recipient_id: string, status: Notification['status'] = 'Pending'): Notification => ({
  notification_id: 'N001', decision_id: 'B001', recipient_id, kind: 'action', work_ids: [], status,
  supersedes_id: null, content: { redacted: false, your_items: [], decision_type: null, decision_text: null, decider_id: null, safe_context: null, message: '' },
  history: [], created_at: '', updated_at: '',
})

describe('role helpers', () => {
  it('derives the manager and direct reports', () => {
    const session = deriveSession(employees[0], employees)
    expect(session.isManager).toBe(true)
    expect(session.directReports.map((employee) => employee.employee_id)).toEqual(['E002', 'E004'])
  })
  it('allows the decision decider to act', () => expect(canActOnDecision(decision('E003'), deriveSession(employees[2], employees))).toBe(true))
  it('allows a manager of the decider to act', () => expect(canActOnDecision(decision('E002'), deriveSession(employees[0], employees))).toBe(true))
  it('rejects an unrelated user', () => expect(canActOnDecision(decision('E003'), deriveSession(employees[3], employees))).toBe(false))
  it('rejects restricted confidential actions for internal users', () => expect(canActOnDecision(decision('E003', 'Confidential'), deriveSession(employees[2], employees))).toBe(false))
  it('rejects a redacted decider', () => expect(canActOnDecision(decision('REDACTED'), deriveSession(employees[0], employees))).toBe(false))
  it('allows confidential users to see admin', () => expect(canSeeAdmin(deriveSession(employees[0], employees))).toBe(true))
  it('hides admin from internal users', () => expect(canSeeAdmin(deriveSession(employees[2], employees))).toBe(false))
  it('redirects non-confidential users away from the admin route', () => {
    expect(adminRedirectTarget(deriveSession(employees[2], employees))).toBe('/overview')
    expect(adminRedirectTarget(deriveSession(employees[0], employees))).toBeNull()
    expect(adminRedirectTarget(deriveSession(null, employees))).toBe('/overview')
  })
  it('sends signed-out users to login with the requested path', () => {
    expect(authRedirectTarget(null, '/decisions')).toBe('/login?next=%2Fdecisions')
    expect(authRedirectTarget(employees[0], '/decisions')).toBeNull()
  })
  it('allows only the notification recipient to transition', () => {
    const session = deriveSession(employees[2], employees)
    expect(canTransition(notification('E003'), session)).toBe(true)
    expect(canTransition(notification('E004'), session)).toBe(false)
  })
  it('uses the same authority rule for resolution', () => expect(canResolve(decision('E002'), deriveSession(employees[0], employees))).toBe(true))
  it.each([
    ['Pending', ['Acknowledged', 'Blocked']],
    ['Acknowledged', ['InProgress', 'Blocked']],
    ['InProgress', ['Completed', 'Blocked']],
    ['Blocked', ['InProgress']],
    ['Completed', []],
  ])('allows transitions from %s', (status, expected) => expect(allowedTransitions(status)).toEqual(expected))
})
