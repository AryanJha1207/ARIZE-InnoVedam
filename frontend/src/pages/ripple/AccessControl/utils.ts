/**
 * RIPPLE Access Control & Confidentiality — Utilities
 */

import type { UserAccessRecord, RoleRecord, AccessPolicyRecord, ConfidentialityLevel, PreviewScenarioDecision } from './data'

export function exportAccessReportCSV(users: UserAccessRecord[], _roles?: RoleRecord[], _policies?: AccessPolicyRecord[]): void {
  const headers = [
    'Employee ID',
    'Name',
    'Email',
    'Team',
    'Department',
    'Assigned Role',
    'Clearance Level',
    'Account Status',
    'Last Activity',
  ]

  const rows = users.map((u) => [
    u.employeeId,
    `"${u.name}"`,
    u.email,
    `"${u.team}"`,
    `"${u.department}"`,
    `"${u.roleName}"`,
    u.clearance,
    u.accountStatus,
    `"${u.lastActivity}"`,
  ])

  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
  downloadBlob(csv, `ripple-access-report-${new Date().toISOString().slice(0, 10)}.csv`)
}

function downloadBlob(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export const CLEARANCE_RANKS: Record<string, number> = {
  Public: 1,
  Internal: 2,
  Confidential: 3,
  Restricted: 4,
}

export const CONFIDENTIALITY_RANKS: Record<ConfidentialityLevel, number> = {
  Public: 1,
  Internal: 2,
  Confidential: 3,
  'Highly Confidential': 4,
}

export interface AccessPreviewEvaluation {
  hasClearance: boolean
  canViewDecision: boolean
  canViewJustification: boolean
  canViewBudget: boolean
  canViewIndirectImpacts: boolean
  canViewPersonnelDetails: boolean
  rationale: string[]
}

/**
 * Deterministic Access Simulation Engine
 * Evaluates what an employee can see given their clearance, role, and the decision confidentiality level.
 */
export function evaluateAccessPreview(
  user: UserAccessRecord,
  userRole: RoleRecord | undefined,
  decision: PreviewScenarioDecision,
  simulatedLevel: ConfidentialityLevel
): AccessPreviewEvaluation {
  const userRank = CLEARANCE_RANKS[user.clearance] || 1
  const decisionRank = CONFIDENTIALITY_RANKS[simulatedLevel] || 1

  const isSuspended = user.accountStatus === 'suspended'
  const isExecOrAdmin = user.roleId === 'ROLE-ADMIN' || user.roleId === 'ROLE-EXEC'
  const isDecisionOwner = user.name === decision.owner || user.roleId === 'ROLE-DEC-OWNER'
  const isTeamLead = user.roleId === 'ROLE-TEAM-LEAD'

  if (isSuspended) {
    return {
      hasClearance: false,
      canViewDecision: false,
      canViewJustification: false,
      canViewBudget: false,
      canViewIndirectImpacts: false,
      canViewPersonnelDetails: false,
      rationale: [
        'User account is currently SUSPENDED. All decision data and graph access are blocked.',
      ],
    }
  }

  const hasClearance = userRank >= decisionRank
  const rationale: string[] = []

  // Decision View
  let canViewDecision = false
  if (simulatedLevel === 'Public' || simulatedLevel === 'Internal') {
    canViewDecision = true
    rationale.push(`Decision is classified as ${simulatedLevel}; general enterprise access permitted.`)
  } else if (hasClearance || isExecOrAdmin || isDecisionOwner) {
    canViewDecision = true
    rationale.push(`User clearance (${user.clearance}) satisfies the ${simulatedLevel} security threshold.`)
  } else {
    canViewDecision = false
    rationale.push(`Clearance (${user.clearance}) is insufficient for ${simulatedLevel} charters. Access denied.`)
  }

  // Business Justification
  let canViewJustification = false
  if (simulatedLevel === 'Highly Confidential') {
    canViewJustification = isExecOrAdmin || isDecisionOwner
    if (canViewJustification) {
      rationale.push('Executive/Owner status grants unredacted business justification viewing.')
    } else {
      rationale.push('Strategic rationale is REDACTED under Highly Confidential policy.')
    }
  } else if (simulatedLevel === 'Confidential') {
    canViewJustification = hasClearance || isExecOrAdmin || isDecisionOwner || isTeamLead
    if (!canViewJustification) {
      rationale.push('Business justification is sealed to Confidential clearance holders.')
    }
  } else {
    canViewJustification = true
  }

  // Budget
  let canViewBudget = false
  if (isExecOrAdmin || (hasClearance && userRank >= 3)) {
    canViewBudget = true
    rationale.push('Financial impact disclosure authorized by Executive/Finance clearance.')
  } else {
    canViewBudget = false
    rationale.push('Financial figures and CapEx budgets are HIDDEN from standard roles.')
  }

  // Indirect Impacts
  let canViewIndirectImpacts = false
  if (canViewDecision && (hasClearance || isExecOrAdmin || isDecisionOwner || isTeamLead)) {
    canViewIndirectImpacts = true
    rationale.push('Multi-hop cascading ripple analysis is enabled for this stakeholder level.')
  } else {
    canViewIndirectImpacts = false
    rationale.push('Downstream indirect consequences are masked to prevent speculative disclosure.')
  }

  // Personnel Details
  let canViewPersonnelDetails = false
  if (userRole?.permissions.includes('impact:employee_details') && hasClearance) {
    canViewPersonnelDetails = true
    rationale.push('Role holds permission grant [impact:employee_details] with valid clearance.')
  } else {
    canViewPersonnelDetails = false
    rationale.push('Specific employee names on impacted tasks are anonymized by privacy boundary.')
  }

  return {
    hasClearance,
    canViewDecision,
    canViewJustification,
    canViewBudget,
    canViewIndirectImpacts,
    canViewPersonnelDetails,
    rationale,
  }
}
