import type { Employee, DecisionSummary, DecisionDetail, Notification } from '@/types'

// Pure role derivation functions - no React dependencies

export interface Session {
  user: Employee | null
  employees: Employee[]
  byId: Record<string, Employee>
  clearance: 'Internal' | 'Confidential' | null
  isManager: boolean
  directReports: Employee[]
  isConfidential: boolean
}

export function deriveSession(user: Employee | null, employees: Employee[]): Session {
  const byId: Record<string, Employee> = {}
  employees.forEach((e) => { byId[e.employee_id] = e })

  if (!user) {
    return {
      user: null,
      employees,
      byId,
      clearance: null,
      isManager: false,
      directReports: [],
      isConfidential: false,
    }
  }

  const clearance = user.clearance
  const isConfidential = clearance === 'Confidential'
  const isManager = user.role === 'Manager'
  const directReports = employees.filter((e) => e.manager_id === user.employee_id)

  return {
    user,
    employees,
    byId,
    clearance,
    isManager,
    directReports,
    isConfidential,
  }
}

export function canActOnDecision(decision: DecisionSummary | DecisionDetail, session: Session): boolean {
  if (!session.user) return false
  const detail = 'decision' in decision
  const visibility = detail ? decision.decision.visibility : decision.visibility
  if (!session.isConfidential && visibility === 'Confidential') return false

  const deciderId = detail ? decision.decision.decider_id : decision.decider_id
  if (deciderId === 'REDACTED') return false

  const isDecider = deciderId === session.user.employee_id
  const isManagerOfDecider = session.directReports.some((report: Employee) => report.employee_id === deciderId)

  return isDecider || isManagerOfDecider
}

export function canTransition(notification: Notification, session: Session): boolean {
  if (!session.user) return false
  return notification.recipient_id === session.user.employee_id
}

export function canResolve(decisionLike: DecisionSummary | DecisionDetail, session: Session): boolean {
  return canActOnDecision(decisionLike, session)
}

export function canSeeAdmin(session: Session): boolean {
  return session.isConfidential
}

export function adminRedirectTarget(session: Session): string | null {
  return canSeeAdmin(session) ? null : '/overview'
}

export function authRedirectTarget(user: Employee | null, pathname: string): string | null {
  return user ? null : `/login?next=${encodeURIComponent(pathname)}`
}

export const ACTION_TRANSITIONS: Record<string, string[]> = {
  Pending: ['Acknowledged', 'Blocked'],
  Acknowledged: ['InProgress', 'Blocked'],
  InProgress: ['Completed', 'Blocked'],
  Blocked: ['InProgress'],
  Completed: [],
  Withdrawn: [],
  ReviewRequired: [],
}

export function allowedTransitions(status: string): string[] {
  return ACTION_TRANSITIONS[status] || []
}
