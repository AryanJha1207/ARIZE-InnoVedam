/**
 * RIPPLE Smart Notification Center — Demonstration Data
 * -----------------------------------------------------
 * Synthetic notification records aligned with RIPPLE Decisions demo data.
 * Frontend-only simulation; separate from official challenge dataset.
 */

export type NotificationCategory =
  | 'decision_update'
  | 'task_assignment'
  | 'approval_request'
  | 'reversal_alert'
  | 'acknowledgement'

export type NotificationSeverity = 'informational' | 'important' | 'urgent' | 'critical'
export type NotificationPriority = 'critical' | 'high' | 'medium' | 'low'
export type AcknowledgementStatus = 'not_required' | 'pending' | 'acknowledged'
export type DateGroup = 'Today' | 'Yesterday' | 'Earlier'

export interface NotificationRecord {
  id: string
  title: string
  shortDescription: string
  fullMessage: string
  category: NotificationCategory
  severity: NotificationSeverity
  priority: NotificationPriority
  read: boolean
  sender: string
  senderRole: string
  recipient: string
  timestamp: string
  dateGroup: DateGroup
  relatedDecisionId?: string
  relatedDecisionTitle?: string
  isReversedDecision?: boolean
  relatedTaskId?: string
  relatedTaskTitle?: string
  confidentiality: 'Public' | 'Internal' | 'Confidential' | 'Restricted'
  requiredAction?: string
  acknowledgementStatus: AcknowledgementStatus
  acknowledgedAt?: string
}

export interface NotificationPreferences {
  decisionUpdates: boolean
  taskAssignments: boolean
  approvalRequests: boolean
  reversalAlerts: boolean
  urgentNotifications: boolean
}

export const DEFAULT_PREFERENCES: NotificationPreferences = {
  decisionUpdates: true,
  taskAssignments: true,
  approvalRequests: true,
  reversalAlerts: true,
  urgentNotifications: true,
}

export const initialNotifications: NotificationRecord[] = [
  {
    id: 'NTF-101',
    title: 'Cloud Migration Strategy Q1 2026 Approved',
    shortDescription: 'Executive Committee approved DEC-2026-014. 4 teams and 87 stakeholders are affected.',
    fullMessage:
      'The Executive Committee has approved DEC-2026-014 (Cloud Migration Strategy Q1 2026) with a phased rollout requirement starting 15 Jan 2027. Platform Engineering, Engineering, Operations, and Finance must confirm cutover readiness.',
    category: 'decision_update',
    severity: 'critical',
    priority: 'critical',
    read: false,
    sender: 'Sarah Mitchell',
    senderRole: 'CEO',
    recipient: 'Alexandra Chen (Head of Operations)',
    timestamp: '2026-11-29T01:10:00Z',
    dateGroup: 'Today',
    relatedDecisionId: 'DEC-2026-014',
    relatedDecisionTitle: 'Cloud Migration Strategy Q1 2026',
    confidentiality: 'Confidential',
    requiredAction: 'Acknowledge operational rollout schedule and confirm Q1 maintenance windows.',
    acknowledgementStatus: 'pending',
  },
  {
    id: 'NTF-102',
    title: 'Decision Reversed: Vendor Contract Termination — Infra',
    shortDescription: 'DEC-2026-009 has been reversed due to legacy disaster-recovery dependencies.',
    fullMessage:
      'Decision DEC-2026-009 (Vendor Contract Termination — Infra) has been formally reversed. All colocation decommissioning workstreams are halted immediately, and a 6-month extension is being executed.',
    category: 'reversal_alert',
    severity: 'urgent',
    priority: 'high',
    read: false,
    sender: 'Alexandra Chen',
    senderRole: 'Head of Operations',
    recipient: 'Operations & Platform Leads',
    timestamp: '2026-11-29T00:35:00Z',
    dateGroup: 'Today',
    relatedDecisionId: 'DEC-2026-009',
    relatedDecisionTitle: 'Vendor Contract Termination — Infra',
    isReversedDecision: true,
    confidentiality: 'Confidential',
    requiredAction: 'Acknowledge rollback notice and halt colocation termination checklist.',
    acknowledgementStatus: 'pending',
  },
  {
    id: 'NTF-103',
    title: 'Approval Requested: Headcount Restructuring — Q1',
    shortDescription: 'Marcus Webb submitted DEC-2026-013 for executive sign-off before Feb 1 effective date.',
    fullMessage:
      'Marcus Webb (VP People) has submitted DEC-2026-013 (Headcount Restructuring — Q1) for executive approval. Please review affected reporting lines and operational impact across 142 stakeholders.',
    category: 'approval_request',
    severity: 'urgent',
    priority: 'critical',
    read: false,
    sender: 'Marcus Webb',
    senderRole: 'VP People',
    recipient: 'Alexandra Chen (Head of Operations)',
    timestamp: '2026-11-28T22:15:00Z',
    dateGroup: 'Today',
    relatedDecisionId: 'DEC-2026-013',
    relatedDecisionTitle: 'Headcount Restructuring — Q1',
    confidentiality: 'Restricted',
    requiredAction: 'Review restructuring proposal and record approval or feedback.',
    acknowledgementStatus: 'not_required',
  },
  {
    id: 'NTF-104',
    title: 'Task Assigned: Q1 Maintenance Blackout Calendar',
    shortDescription: 'New operational task assigned under Cloud Migration Strategy Q1 2026.',
    fullMessage:
      'You have been assigned task TSK-408 to coordinate Q1 maintenance blackout dates with Platform Engineering and Enterprise Support ahead of the cloud migration cutover.',
    category: 'task_assignment',
    severity: 'important',
    priority: 'high',
    read: false,
    sender: 'David Park',
    senderRole: 'CTO',
    recipient: 'Alexandra Chen (Head of Operations)',
    timestamp: '2026-11-28T16:40:00Z',
    dateGroup: 'Yesterday',
    relatedDecisionId: 'DEC-2026-014',
    relatedDecisionTitle: 'Cloud Migration Strategy Q1 2026',
    relatedTaskId: 'TSK-408',
    relatedTaskTitle: 'Coordinate Q1 maintenance blackout dates',
    confidentiality: 'Internal',
    requiredAction: 'Publish confirmed blackout dates in My Tasks by Dec 5.',
    acknowledgementStatus: 'pending',
  },
  {
    id: 'NTF-105',
    title: 'Approval Requested: Zero-Trust Access Policy Enforcement',
    shortDescription: 'David Park requested review for DEC-2026-008 impacting 120 staff members.',
    fullMessage:
      'CTO David Park has submitted DEC-2026-008 (Zero-Trust Access Policy Enforcement) to satisfy SOC 2 Type II audit controls. Hardware MFA rollout requires Operations logistics sign-off.',
    category: 'approval_request',
    severity: 'important',
    priority: 'high',
    read: true,
    sender: 'David Park',
    senderRole: 'CTO',
    recipient: 'Alexandra Chen (Head of Operations)',
    timestamp: '2026-11-28T11:20:00Z',
    dateGroup: 'Yesterday',
    relatedDecisionId: 'DEC-2026-008',
    relatedDecisionTitle: 'Zero-Trust Access Policy Enforcement',
    confidentiality: 'Confidential',
    requiredAction: 'Review hardware key distribution plan.',
    acknowledgementStatus: 'not_required',
  },
  {
    id: 'NTF-106',
    title: 'Acknowledgement Required: Budget Reallocation 2026',
    shortDescription: 'Priya Kapoor updated departmental cost-centre caps under DEC-2026-012.',
    fullMessage:
      'Following approval of DEC-2026-012 (Budget Reallocation 2026), updated Q1 cost-centre ceilings are now active. All department heads must acknowledge the new procurement freeze guidelines.',
    category: 'acknowledgement',
    severity: 'important',
    priority: 'medium',
    read: false,
    sender: 'Priya Kapoor',
    senderRole: 'CFO',
    recipient: 'Department Heads',
    timestamp: '2026-11-28T09:05:00Z',
    dateGroup: 'Yesterday',
    relatedDecisionId: 'DEC-2026-012',
    relatedDecisionTitle: 'Budget Reallocation 2026',
    confidentiality: 'Confidential',
    requiredAction: 'Acknowledge Q1 procurement freeze guidelines.',
    acknowledgementStatus: 'pending',
  },
  {
    id: 'NTF-107',
    title: 'Task Assigned: Update P1 Escalation Rota',
    shortDescription: 'Support SLA Revision (DEC-2026-007) requires 15-minute escalation coverage.',
    fullMessage:
      'Under DEC-2026-007 (Support SLA Revision — Enterprise Tier), Operations must verify the 24/7 follow-the-sun escalation rota for Enterprise Plus customers.',
    category: 'task_assignment',
    severity: 'informational',
    priority: 'medium',
    read: true,
    sender: 'Nina Reeves',
    senderRole: 'VP Customer Success',
    recipient: 'Alexandra Chen (Head of Operations)',
    timestamp: '2026-11-26T15:30:00Z',
    dateGroup: 'Earlier',
    relatedDecisionId: 'DEC-2026-007',
    relatedDecisionTitle: 'Support SLA Revision — Enterprise Tier',
    relatedTaskId: 'TSK-392',
    relatedTaskTitle: 'Verify 24/7 P1 escalation rota',
    confidentiality: 'Internal',
    requiredAction: 'Confirm on-call coverage in My Tasks.',
    acknowledgementStatus: 'acknowledged',
    acknowledgedAt: '2026-11-26T17:10:00Z',
  },
  {
    id: 'NTF-108',
    title: 'Decision Update: Go-to-Market Pivot — APAC Region',
    shortDescription: 'DEC-2026-011 partner-led APAC model approved for Jan 10 rollout.',
    fullMessage:
      'James Okafor’s proposal DEC-2026-011 (Go-to-Market Pivot — APAC Region) has been approved. Partner deal-registration workflows are being configured in CRM.',
    category: 'decision_update',
    severity: 'informational',
    priority: 'low',
    read: true,
    sender: 'James Okafor',
    senderRole: 'VP Sales',
    recipient: 'All Leadership',
    timestamp: '2026-11-25T13:45:00Z',
    dateGroup: 'Earlier',
    relatedDecisionId: 'DEC-2026-011',
    relatedDecisionTitle: 'Go-to-Market Pivot — APAC Region',
    confidentiality: 'Internal',
    acknowledgementStatus: 'acknowledged',
    acknowledgedAt: '2026-11-25T16:00:00Z',
  },
]
