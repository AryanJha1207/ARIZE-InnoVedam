import type { ActionStatus, DecisionStatus, Visibility, ImpactKind, Clearance } from '@/types'

export type BadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'brand'

export interface StatusMeta {
  label: string
  tone: BadgeTone
  icon: string
}

const ACTION_STATUS_MAP: Record<ActionStatus, StatusMeta> = {
  Pending: { label: 'Pending', tone: 'warning', icon: 'clock' },
  Acknowledged: { label: 'Acknowledged', tone: 'info', icon: 'check-circle' },
  InProgress: { label: 'In Progress', tone: 'brand', icon: 'loader' },
  Completed: { label: 'Completed', tone: 'success', icon: 'check-check' },
  Blocked: { label: 'Blocked', tone: 'danger', icon: 'alert-circle' },
  Withdrawn: { label: 'Withdrawn', tone: 'neutral', icon: 'x-circle' },
  ReviewRequired: { label: 'Review Required', tone: 'danger', icon: 'alert-octagon' },
}

const DECISION_STATUS_MAP: Record<DecisionStatus, StatusMeta> = {
  Draft: { label: 'Draft', tone: 'neutral', icon: 'file-text' },
  Approved: { label: 'Approved', tone: 'success', icon: 'check-circle' },
  Revised: { label: 'Revised', tone: 'info', icon: 'rotate-ccw' },
  Reversed: { label: 'Reversed', tone: 'danger', icon: 'rotate-ccw' },
}

const VISIBILITY_MAP: Record<Visibility, StatusMeta> = {
  Internal: { label: 'Internal', tone: 'info', icon: 'shield' },
  Confidential: { label: 'Confidential', tone: 'danger', icon: 'lock' },
}

const IMPACT_KIND_MAP: Record<ImpactKind, StatusMeta> = {
  root: { label: 'Root', tone: 'brand', icon: 'circle' },
  direct: { label: 'Direct', tone: 'info', icon: 'arrow-right' },
  indirect: { label: 'Indirect', tone: 'neutral', icon: 'arrow-right-left' },
}

const ROLE_MAP: Record<string, StatusMeta> = {
  Manager: { label: 'Manager', tone: 'brand', icon: 'users' },
  Specialist: { label: 'Specialist', tone: 'info', icon: 'briefcase' },
  Associate: { label: 'Associate', tone: 'neutral', icon: 'user' },
  Executive: { label: 'Executive', tone: 'success', icon: 'crown' },
  Lead: { label: 'Lead', tone: 'warning', icon: 'star' },
}

const CLEARANCE_MAP: Record<Clearance, StatusMeta> = {
  Internal: { label: 'Internal', tone: 'info', icon: 'shield' },
  Confidential: { label: 'Confidential', tone: 'danger', icon: 'lock' },
}

export function getActionStatusMeta(status: ActionStatus): StatusMeta {
  return ACTION_STATUS_MAP[status] || { label: status, tone: 'neutral', icon: 'help-circle' }
}

export function getDecisionStatusMeta(status: DecisionStatus): StatusMeta {
  return DECISION_STATUS_MAP[status] || { label: status, tone: 'neutral', icon: 'help-circle' }
}

export function getVisibilityMeta(visibility: Visibility): StatusMeta {
  return VISIBILITY_MAP[visibility] || { label: visibility, tone: 'neutral', icon: 'help-circle' }
}

export function getImpactKindMeta(kind: ImpactKind): StatusMeta {
  return IMPACT_KIND_MAP[kind] || { label: kind, tone: 'neutral', icon: 'help-circle' }
}

export function getRoleMeta(role: string): StatusMeta {
  return ROLE_MAP[role] || { label: role, tone: 'neutral', icon: 'user' }
}

export function getClearanceMeta(clearance: Clearance): StatusMeta {
  return CLEARANCE_MAP[clearance] || { label: clearance, tone: 'neutral', icon: 'help-circle' }
}