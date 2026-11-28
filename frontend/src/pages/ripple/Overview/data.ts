/**
 * RIPPLE Executive Overview — Demonstration Data
 * ------------------------------------------------
 * All values below are synthetic demo data for UI/UX development purposes.
 * They do not represent real organisational metrics or hackathon dataset results.
 */

// ─── Metrics ─────────────────────────────────────────────────────────────────

export interface MetricValue {
  value: number | string
  trend: number          // % change vs prior period (positive = up)
  trendLabel: string
}

export interface DashboardMetrics {
  activeDecisions:        MetricValue
  stakeholdersAffected:   MetricValue
  pendingAcknowledgements: MetricValue
  criticalUnresolved:     MetricValue
  reversedDecisions:      MetricValue
  decisionHealth:         MetricValue & { score: number } // 0-100
}

export const demoMetrics: DashboardMetrics = {
  activeDecisions:        { value: 24,  trend: +12.5, trendLabel: 'vs last month' },
  stakeholdersAffected:   { value: 318, trend: +8.3,  trendLabel: 'vs last month' },
  pendingAcknowledgements:{ value: 47,  trend: -6.1,  trendLabel: 'vs last month' },
  criticalUnresolved:     { value: 9,   trend: +2,    trendLabel: 'vs last month' },
  reversedDecisions:      { value: 3,   trend: -40,   trendLabel: 'vs last month' },
  decisionHealth:         { value: '84%', trend: +3.2, trendLabel: 'vs last month', score: 84 },
}

// ─── Activity chart ───────────────────────────────────────────────────────────

export interface ActivityPoint {
  week: string
  created: number
  approved: number
  reversed: number
}

export const demoActivityData: ActivityPoint[] = [
  { week: 'Week 1',  created: 4,  approved: 2, reversed: 0 },
  { week: 'Week 2',  created: 7,  approved: 5, reversed: 1 },
  { week: 'Week 3',  created: 5,  approved: 6, reversed: 0 },
  { week: 'Week 4',  created: 9,  approved: 7, reversed: 1 },
  { week: 'Week 5',  created: 6,  approved: 8, reversed: 0 },
  { week: 'Week 6',  created: 11, approved: 9, reversed: 2 },
  { week: 'Week 7',  created: 8,  approved: 7, reversed: 1 },
  { week: 'Week 8',  created: 13, approved: 10,reversed: 0 },
  { week: 'Week 9',  created: 10, approved: 11,reversed: 1 },
  { week: 'Week 10', created: 15, approved: 12,reversed: 1 },
  { week: 'Week 11', created: 12, approved: 14,reversed: 0 },
  { week: 'Week 12', created: 18, approved: 15,reversed: 2 },
]

// ─── Status distribution ──────────────────────────────────────────────────────

export interface StatusSlice {
  name: string
  value: number
  color: string
}

export const demoStatusDistribution: StatusSlice[] = [
  { name: 'Active',      value: 24, color: '#2563eb' },
  { name: 'Under Review',value: 11, color: '#7c3aed' },
  { name: 'Draft',       value: 8,  color: '#94a3b8' },
  { name: 'Completed',   value: 39, color: '#16a34a' },
  { name: 'Reversed',    value: 3,  color: '#dc2626' },
]

// ─── Impact by team ───────────────────────────────────────────────────────────

export interface TeamImpact {
  team: string
  affectedEmployees: number
  workItems: number
  critical: number
}

export const demoTeamImpact: TeamImpact[] = [
  { team: 'Engineering',      affectedEmployees: 72, workItems: 43, critical: 3 },
  { team: 'Product',          affectedEmployees: 28, workItems: 19, critical: 1 },
  { team: 'Operations',       affectedEmployees: 61, workItems: 37, critical: 2 },
  { team: 'Finance',          affectedEmployees: 34, workItems: 22, critical: 2 },
  { team: 'Sales',            affectedEmployees: 55, workItems: 28, critical: 1 },
  { team: 'Customer Success', affectedEmployees: 42, workItems: 24, critical: 0 },
  { team: 'HR',               affectedEmployees: 19, workItems: 11, critical: 0 },
]

// ─── Org impact table ─────────────────────────────────────────────────────────

export type Severity = 'critical' | 'high' | 'medium' | 'low'

export interface OrgImpactRow {
  id: string
  team: string
  department: string
  affectedEmployees: number
  impactedItems: number
  criticalCount: number
  severity: Severity
  topDecision: string
}

export const demoOrgImpact: OrgImpactRow[] = [
  { id: 'oi1', team: 'Platform Engineering', department: 'Technology',    affectedEmployees: 48, impactedItems: 31, criticalCount: 3, severity: 'critical', topDecision: 'Cloud Migration Strategy' },
  { id: 'oi2', team: 'Central Operations',   department: 'Operations',    affectedEmployees: 61, impactedItems: 37, criticalCount: 2, severity: 'high',     topDecision: 'Headcount Restructuring Q1' },
  { id: 'oi3', team: 'Revenue Finance',      department: 'Finance',       affectedEmployees: 34, impactedItems: 22, criticalCount: 2, severity: 'high',     topDecision: 'Budget Reallocation 2026' },
  { id: 'oi4', team: 'Enterprise Sales',     department: 'Sales',         affectedEmployees: 55, impactedItems: 28, criticalCount: 1, severity: 'medium',   topDecision: 'Go-to-Market Pivot APAC' },
  { id: 'oi5', team: 'Product Design',       department: 'Product',       affectedEmployees: 18, impactedItems: 14, criticalCount: 1, severity: 'medium',   topDecision: 'UX Overhaul Initiative' },
  { id: 'oi6', team: 'Customer Success',     department: 'CX',            affectedEmployees: 42, impactedItems: 24, criticalCount: 0, severity: 'low',      topDecision: 'Support SLA Revision' },
  { id: 'oi7', team: 'People Operations',    department: 'HR',            affectedEmployees: 19, impactedItems: 11, criticalCount: 0, severity: 'low',      topDecision: 'Remote Work Policy Update' },
]

// ─── Recent decisions ─────────────────────────────────────────────────────────

export type DecisionStatus = 'active' | 'under_review' | 'draft' | 'completed' | 'reversed'
export type Priority = 'critical' | 'high' | 'medium' | 'low'

export interface RecentDecision {
  id: string
  title: string
  owner: string
  ownerRole: string
  date: string
  status: DecisionStatus
  priority: Priority
  affectedTeams: string[]
  stakeholderCount: number
}

export const demoRecentDecisions: RecentDecision[] = [
  { id: 'D-2024',  title: 'Cloud Migration Strategy Q1 2026',       owner: 'Alexandra Chen',  ownerRole: 'Head of Operations',  date: '2026-11-28', status: 'active',       priority: 'critical', affectedTeams: ['Engineering', 'Finance', 'Operations'], stakeholderCount: 87 },
  { id: 'D-2023',  title: 'Headcount Restructuring — Q1',           owner: 'Marcus Webb',     ownerRole: 'VP People',           date: '2026-11-26', status: 'under_review', priority: 'critical', affectedTeams: ['HR', 'Finance', 'All Teams'],            stakeholderCount: 142 },
  { id: 'D-2022',  title: 'Budget Reallocation 2026',               owner: 'Priya Kapoor',    ownerRole: 'CFO',                 date: '2026-11-24', status: 'active',       priority: 'high',     affectedTeams: ['Finance', 'Product', 'Sales'],           stakeholderCount: 63 },
  { id: 'D-2021',  title: 'Go-to-Market Pivot — APAC Region',       owner: 'James Okafor',    ownerRole: 'VP Sales',            date: '2026-11-22', status: 'active',       priority: 'high',     affectedTeams: ['Sales', 'Marketing', 'CS'],              stakeholderCount: 55 },
  { id: 'D-2020',  title: 'Remote Work Policy Update',              owner: 'Sandra Voss',     ownerRole: 'HR Director',         date: '2026-11-20', status: 'completed',    priority: 'medium',   affectedTeams: ['All Teams'],                             stakeholderCount: 318 },
  { id: 'D-2019',  title: 'UX Overhaul Initiative',                 owner: 'Leo Martins',     ownerRole: 'Head of Design',      date: '2026-11-18', status: 'draft',        priority: 'medium',   affectedTeams: ['Product', 'Engineering'],                stakeholderCount: 29 },
  { id: 'D-2018',  title: 'Support SLA Revision',                   owner: 'Nina Reeves',     ownerRole: 'VP Customer Success', date: '2026-11-16', status: 'completed',    priority: 'low',      affectedTeams: ['Customer Success', 'Engineering'],       stakeholderCount: 44 },
  { id: 'D-2017',  title: 'Vendor Contract Termination — Infra',    owner: 'Alexandra Chen',  ownerRole: 'Head of Operations',  date: '2026-11-14', status: 'reversed',     priority: 'high',     affectedTeams: ['Engineering', 'Finance'],                stakeholderCount: 31 },
  { id: 'D-2016',  title: 'Office Lease Renegotiation',             owner: 'Marcus Webb',     ownerRole: 'VP People',           date: '2026-11-12', status: 'completed',    priority: 'low',      affectedTeams: ['HR', 'Operations'],                     stakeholderCount: 24 },
  { id: 'D-2015',  title: 'Data Governance Framework v2',           owner: 'Priya Kapoor',    ownerRole: 'CFO',                 date: '2026-11-10', status: 'active',       priority: 'medium',   affectedTeams: ['Engineering', 'Legal', 'Finance'],      stakeholderCount: 38 },
]

// ─── Pending actions ──────────────────────────────────────────────────────────

export type ActionType = 'acknowledgement' | 'overdue_task' | 'critical_impact' | 'review_required'

export interface PendingAction {
  id: string
  type: ActionType
  title: string
  description: string
  decisionId: string
  decisionTitle: string
  dueDate: string
  overdue: boolean
  assignee?: string
}

export const demoPendingActions: PendingAction[] = [
  { id: 'pa1', type: 'review_required',  title: 'Review Required',         description: 'Headcount Restructuring needs C-suite approval before proceeding.', decisionId: 'D-2023', decisionTitle: 'Headcount Restructuring — Q1',         dueDate: '2026-11-30', overdue: false },
  { id: 'pa2', type: 'critical_impact',  title: 'Critical Impact Unresolved', description: '3 platform engineering workstreams are blocked on cloud migration.', decisionId: 'D-2024', decisionTitle: 'Cloud Migration Strategy Q1 2026',   dueDate: '2026-11-29', overdue: true  },
  { id: 'pa3', type: 'acknowledgement',  title: 'Awaiting Acknowledgement',  description: '23 stakeholders in Finance have not acknowledged budget reallocation.', decisionId: 'D-2022', decisionTitle: 'Budget Reallocation 2026',          dueDate: '2026-11-30', overdue: false },
  { id: 'pa4', type: 'overdue_task',     title: 'Overdue Task',             description: 'Impact assessment for APAC pivot is 4 days overdue.', decisionId: 'D-2021', decisionTitle: 'Go-to-Market Pivot — APAC Region',       dueDate: '2026-11-25', overdue: true,  assignee: 'James Okafor' },
  { id: 'pa5', type: 'acknowledgement',  title: 'Awaiting Acknowledgement',  description: '8 senior engineers must acknowledge the new data governance policy.', decisionId: 'D-2015', decisionTitle: 'Data Governance Framework v2',       dueDate: '2026-12-02', overdue: false },
  { id: 'pa6', type: 'overdue_task',     title: 'Overdue Task',             description: 'Compliance checklist for remote work policy is 2 days past due.', decisionId: 'D-2020', decisionTitle: 'Remote Work Policy Update',           dueDate: '2026-11-27', overdue: true,  assignee: 'Sandra Voss' },
]

// ─── Activity feed ────────────────────────────────────────────────────────────

export type ActivityEvent = 'created' | 'approved' | 'notified' | 'acknowledged' | 'reversed' | 'updated' | 'escalated'

export interface ActivityItem {
  id: string
  event: ActivityEvent
  actor: string
  actorRole: string
  description: string
  decisionId?: string
  decisionTitle?: string
  timestamp: string   // ISO string
}

export const demoActivityFeed: ActivityItem[] = [
  { id: 'act1',  event: 'created',      actor: 'Alexandra Chen',  actorRole: 'Head of Operations',  description: 'created decision', decisionId: 'D-2024', decisionTitle: 'Cloud Migration Strategy Q1 2026',   timestamp: '2026-11-28T16:42:00Z' },
  { id: 'act2',  event: 'approved',     actor: 'Sarah Mitchell',  actorRole: 'CEO',                 description: 'approved decision', decisionId: 'D-2020', decisionTitle: 'Remote Work Policy Update',          timestamp: '2026-11-28T14:20:00Z' },
  { id: 'act3',  event: 'notified',     actor: 'System',          actorRole: 'RIPPLE',              description: 'notified 318 stakeholders of', decisionId: 'D-2020', decisionTitle: 'Remote Work Policy Update', timestamp: '2026-11-28T14:22:00Z' },
  { id: 'act4',  event: 'acknowledged', actor: 'Marcus Webb',     actorRole: 'VP People',           description: 'acknowledged', decisionId: 'D-2023', decisionTitle: 'Headcount Restructuring — Q1',           timestamp: '2026-11-28T12:05:00Z' },
  { id: 'act5',  event: 'escalated',    actor: 'System',          actorRole: 'RIPPLE',              description: 'escalated critical impact on', decisionId: 'D-2024', decisionTitle: 'Cloud Migration Strategy Q1 2026', timestamp: '2026-11-28T10:30:00Z' },
  { id: 'act6',  event: 'updated',      actor: 'Priya Kapoor',    actorRole: 'CFO',                 description: 'updated affected scope of', decisionId: 'D-2022', decisionTitle: 'Budget Reallocation 2026',    timestamp: '2026-11-27T17:15:00Z' },
  { id: 'act7',  event: 'created',      actor: 'James Okafor',    actorRole: 'VP Sales',            description: 'created decision', decisionId: 'D-2021', decisionTitle: 'Go-to-Market Pivot — APAC Region',   timestamp: '2026-11-27T11:00:00Z' },
  { id: 'act8',  event: 'reversed',     actor: 'Alexandra Chen',  actorRole: 'Head of Operations',  description: 'reversed decision', decisionId: 'D-2017', decisionTitle: 'Vendor Contract Termination — Infra', timestamp: '2026-11-26T09:45:00Z' },
  { id: 'act9',  event: 'acknowledged', actor: 'Leo Martins',     actorRole: 'Head of Design',      description: 'acknowledged', decisionId: 'D-2019', decisionTitle: 'UX Overhaul Initiative',                 timestamp: '2026-11-25T15:30:00Z' },
  { id: 'act10', event: 'approved',     actor: 'Sarah Mitchell',  actorRole: 'CEO',                 description: 'approved decision', decisionId: 'D-2018', decisionTitle: 'Support SLA Revision',               timestamp: '2026-11-25T13:00:00Z' },
  { id: 'act11', event: 'notified',     actor: 'System',          actorRole: 'RIPPLE',              description: 'sent 44 stakeholder notifications for', decisionId: 'D-2018', decisionTitle: 'Support SLA Revision', timestamp: '2026-11-25T13:02:00Z' },
  { id: 'act12', event: 'created',      actor: 'Leo Martins',     actorRole: 'Head of Design',      description: 'created decision', decisionId: 'D-2019', decisionTitle: 'UX Overhaul Initiative',              timestamp: '2026-11-24T10:00:00Z' },
]

// ─── Date range options ───────────────────────────────────────────────────────

export const dateRangeOptions = [
  { value: '7d',  label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: 'ytd', label: 'Year to date' },
  { value: 'all', label: 'All time' },
] as const

export type DateRangeKey = typeof dateRangeOptions[number]['value']
