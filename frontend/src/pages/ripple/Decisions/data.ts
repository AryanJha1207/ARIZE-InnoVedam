/**
 * RIPPLE Decisions Management — Demonstration Data
 * ------------------------------------------------
 * Synthetic demonstration records for Phase 1 frontend workflows.
 * Not connected to any backend or hackathon dataset.
 */

export type DecisionStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'rejected'
  | 'reversed'

export type DecisionPriority = 'critical' | 'high' | 'medium' | 'low'

export type DecisionCategory =
  | 'Infrastructure'
  | 'Operations'
  | 'Finance'
  | 'People & HR'
  | 'Product'
  | 'Go-to-Market'
  | 'Security & Compliance'

export type ConfidentialityLevel = 'Public' | 'Internal' | 'Confidential' | 'Restricted'

export interface TimelineEvent {
  id: string
  action: string
  actor: string
  actorRole: string
  timestamp: string
  note?: string
  statusAfter?: DecisionStatus
}

export interface DecisionRecord {
  id: string
  title: string
  description: string
  category: DecisionCategory
  owner: string
  ownerRole: string
  createdDate: string
  effectiveDate: string
  priority: DecisionPriority
  status: DecisionStatus
  reason: string
  businessJustification: string
  confidentiality: ConfidentialityLevel
  affectedTeams: string[]
  expectedOperationalChanges: string
  stakeholderCount: number
  timeline: TimelineEvent[]
}

export const DECISION_CATEGORIES: DecisionCategory[] = [
  'Infrastructure',
  'Operations',
  'Finance',
  'People & HR',
  'Product',
  'Go-to-Market',
  'Security & Compliance',
]

export const CONFIDENTIALITY_LEVELS: ConfidentialityLevel[] = [
  'Public',
  'Internal',
  'Confidential',
  'Restricted',
]

export const AVAILABLE_TEAMS: string[] = [
  'Engineering',
  'Platform Engineering',
  'Product',
  'Operations',
  'Finance',
  'Sales',
  'Marketing',
  'Customer Success',
  'People & HR',
  'Legal & Compliance',
]

export const DECISION_OWNERS: { name: string; role: string }[] = [
  { name: 'Alexandra Chen', role: 'Head of Operations' },
  { name: 'Marcus Webb', role: 'VP People' },
  { name: 'Priya Kapoor', role: 'CFO' },
  { name: 'James Okafor', role: 'VP Sales' },
  { name: 'Sandra Voss', role: 'HR Director' },
  { name: 'Leo Martins', role: 'Head of Design' },
  { name: 'Nina Reeves', role: 'VP Customer Success' },
  { name: 'David Park', role: 'CTO' },
]

export const initialDecisions: DecisionRecord[] = [
  {
    id: 'DEC-2026-014',
    title: 'Cloud Migration Strategy Q1 2026',
    description:
      'Migrate core production workloads from legacy on-premise clusters to multi-region managed cloud infrastructure.',
    category: 'Infrastructure',
    owner: 'Alexandra Chen',
    ownerRole: 'Head of Operations',
    createdDate: '2026-11-28',
    effectiveDate: '2027-01-15',
    priority: 'critical',
    status: 'approved',
    reason: 'Eliminate recurring hardware bottlenecks and meet 99.99% SLA commitments.',
    businessJustification:
      'Projected 22% reduction in infrastructure maintenance overhead over 18 months and improved disaster recovery.',
    confidentiality: 'Confidential',
    affectedTeams: ['Engineering', 'Platform Engineering', 'Operations', 'Finance'],
    expectedOperationalChanges:
      'Scheduled maintenance windows across Q1, DevOps on-call rotation updates, and vendor billing consolidation.',
    stakeholderCount: 87,
    timeline: [
      {
        id: 't1',
        action: 'Decision created as draft',
        actor: 'Alexandra Chen',
        actorRole: 'Head of Operations',
        timestamp: '2026-11-25T09:15:00Z',
        statusAfter: 'draft',
      },
      {
        id: 't2',
        action: 'Submitted for executive approval',
        actor: 'Alexandra Chen',
        actorRole: 'Head of Operations',
        timestamp: '2026-11-26T14:30:00Z',
        statusAfter: 'pending_approval',
      },
      {
        id: 't3',
        action: 'Approved by Executive Committee',
        actor: 'Sarah Mitchell',
        actorRole: 'CEO',
        timestamp: '2026-11-28T11:00:00Z',
        note: 'Approved with phased rollout requirement.',
        statusAfter: 'approved',
      },
    ],
  },
  {
    id: 'DEC-2026-013',
    title: 'Headcount Restructuring — Q1',
    description:
      'Realign regional operations pods and consolidate overlapping program management roles.',
    category: 'People & HR',
    owner: 'Marcus Webb',
    ownerRole: 'VP People',
    createdDate: '2026-11-26',
    effectiveDate: '2027-02-01',
    priority: 'critical',
    status: 'pending_approval',
    reason: 'Streamline cross-regional reporting lines and reduce decision latency.',
    businessJustification:
      'Improves span-of-control ratios and reallocates 12% of operational budget to product engineering.',
    confidentiality: 'Restricted',
    affectedTeams: ['People & HR', 'Operations', 'Finance', 'Legal & Compliance'],
    expectedOperationalChanges:
      'Updated reporting lines, revised manager onboarding, and HRIS permission updates.',
    stakeholderCount: 142,
    timeline: [
      {
        id: 't4',
        action: 'Draft created',
        actor: 'Marcus Webb',
        actorRole: 'VP People',
        timestamp: '2026-11-24T10:00:00Z',
        statusAfter: 'draft',
      },
      {
        id: 't5',
        action: 'Submitted for approval',
        actor: 'Marcus Webb',
        actorRole: 'VP People',
        timestamp: '2026-11-26T16:45:00Z',
        note: 'Awaiting CFO and CEO sign-off.',
        statusAfter: 'pending_approval',
      },
    ],
  },
  {
    id: 'DEC-2026-012',
    title: 'Budget Reallocation 2026',
    description:
      'Shift discretionary Q1 marketing spend toward enterprise customer retention and platform reliability.',
    category: 'Finance',
    owner: 'Priya Kapoor',
    ownerRole: 'CFO',
    createdDate: '2026-11-24',
    effectiveDate: '2026-12-15',
    priority: 'high',
    status: 'approved',
    reason: 'Prioritise net revenue retention ahead of annual enterprise renewals.',
    businessJustification:
      'Expected to protect $4.2M in ARR and fund 3 critical reliability initiatives.',
    confidentiality: 'Confidential',
    affectedTeams: ['Finance', 'Marketing', 'Customer Success', 'Product'],
    expectedOperationalChanges:
      'Updated departmental cost centres and Q1 procurement freeze for non-essential campaigns.',
    stakeholderCount: 63,
    timeline: [
      {
        id: 't6',
        action: 'Draft created',
        actor: 'Priya Kapoor',
        actorRole: 'CFO',
        timestamp: '2026-11-21T08:30:00Z',
        statusAfter: 'draft',
      },
      {
        id: 't7',
        action: 'Submitted for approval',
        actor: 'Priya Kapoor',
        actorRole: 'CFO',
        timestamp: '2026-11-22T12:15:00Z',
        statusAfter: 'pending_approval',
      },
      {
        id: 't8',
        action: 'Approved',
        actor: 'Sarah Mitchell',
        actorRole: 'CEO',
        timestamp: '2026-11-24T09:00:00Z',
        statusAfter: 'approved',
      },
    ],
  },
  {
    id: 'DEC-2026-011',
    title: 'Go-to-Market Pivot — APAC Region',
    description:
      'Transition APAC enterprise sales from direct-only to a partner-led channel model.',
    category: 'Go-to-Market',
    owner: 'James Okafor',
    ownerRole: 'VP Sales',
    createdDate: '2026-11-22',
    effectiveDate: '2027-01-10',
    priority: 'high',
    status: 'approved',
    reason: 'Accelerate enterprise market entry in Singapore, Japan, and Australia.',
    businessJustification:
      'Reduces customer acquisition cost by 28% while leveraging established regional integrators.',
    confidentiality: 'Internal',
    affectedTeams: ['Sales', 'Marketing', 'Customer Success', 'Legal & Compliance'],
    expectedOperationalChanges:
      'New partner enablement playbook, revised sales commission tiers, and partner portal access.',
    stakeholderCount: 55,
    timeline: [
      {
        id: 't9',
        action: 'Draft created',
        actor: 'James Okafor',
        actorRole: 'VP Sales',
        timestamp: '2026-11-18T11:20:00Z',
        statusAfter: 'draft',
      },
      {
        id: 't10',
        action: 'Approved',
        actor: 'Sarah Mitchell',
        actorRole: 'CEO',
        timestamp: '2026-11-22T15:10:00Z',
        statusAfter: 'approved',
      },
    ],
  },
  {
    id: 'DEC-2026-010',
    title: 'UX Overhaul Initiative',
    description:
      'Standardise all enterprise customer portals onto the unified RIPPLE design system.',
    category: 'Product',
    owner: 'Leo Martins',
    ownerRole: 'Head of Design',
    createdDate: '2026-11-20',
    effectiveDate: '2027-03-01',
    priority: 'medium',
    status: 'draft',
    reason: 'Resolve UI inconsistency across legacy modules and improve accessibility compliance.',
    businessJustification:
      'Reduces frontend maintenance cost by 35% and meets WCAG 2.1 AA enterprise requirements.',
    confidentiality: 'Internal',
    affectedTeams: ['Product', 'Engineering', 'Customer Success'],
    expectedOperationalChanges:
      'Component library migration sprint across 4 product squads and updated QA checklists.',
    stakeholderCount: 29,
    timeline: [
      {
        id: 't11',
        action: 'Draft created',
        actor: 'Leo Martins',
        actorRole: 'Head of Design',
        timestamp: '2026-11-20T10:05:00Z',
        statusAfter: 'draft',
      },
    ],
  },
  {
    id: 'DEC-2026-009',
    title: 'Vendor Contract Termination — Infra',
    description:
      'Terminate secondary colocation hosting contract ahead of annual auto-renewal.',
    category: 'Infrastructure',
    owner: 'Alexandra Chen',
    ownerRole: 'Head of Operations',
    createdDate: '2026-11-14',
    effectiveDate: '2026-12-01',
    priority: 'high',
    status: 'reversed',
    reason: 'Consolidate hosting footprint under primary cloud provider.',
    businessJustification: 'Annual savings of $180K in colocation fees.',
    confidentiality: 'Confidential',
    affectedTeams: ['Engineering', 'Platform Engineering', 'Finance', 'Legal & Compliance'],
    expectedOperationalChanges:
      'Re-instated colocation contract for 6 months while legacy backup pipelines are decoupled.',
    stakeholderCount: 31,
    timeline: [
      {
        id: 't12',
        action: 'Approved',
        actor: 'Priya Kapoor',
        actorRole: 'CFO',
        timestamp: '2026-11-14T14:00:00Z',
        statusAfter: 'approved',
      },
      {
        id: 't13',
        action: 'Decision reversed',
        actor: 'Alexandra Chen',
        actorRole: 'Head of Operations',
        timestamp: '2026-11-26T09:45:00Z',
        note: 'Legacy disaster-recovery dependency discovered during pre-cutover audit.',
        statusAfter: 'reversed',
      },
    ],
  },
  {
    id: 'DEC-2026-008',
    title: 'Zero-Trust Access Policy Enforcement',
    description:
      'Mandate hardware MFA keys and device posture verification for all production and admin access.',
    category: 'Security & Compliance',
    owner: 'David Park',
    ownerRole: 'CTO',
    createdDate: '2026-11-16',
    effectiveDate: '2026-12-20',
    priority: 'critical',
    status: 'pending_approval',
    reason: 'Satisfy SOC 2 Type II audit controls and mitigate credential-stuffing risks.',
    businessJustification:
      'Required for upcoming enterprise healthcare and financial sector contract renewals.',
    confidentiality: 'Confidential',
    affectedTeams: ['Engineering', 'Platform Engineering', 'Operations', 'Legal & Compliance'],
    expectedOperationalChanges:
      'Hardware key distribution to 120 staff and SSO policy enforcement.',
    stakeholderCount: 120,
    timeline: [
      {
        id: 't14',
        action: 'Submitted for approval',
        actor: 'David Park',
        actorRole: 'CTO',
        timestamp: '2026-11-16T13:20:00Z',
        statusAfter: 'pending_approval',
      },
    ],
  },
  {
    id: 'DEC-2026-007',
    title: 'Support SLA Revision — Enterprise Tier',
    description:
      'Reduce P1 incident response SLA from 60 minutes to 15 minutes for Enterprise Plus customers.',
    category: 'Operations',
    owner: 'Nina Reeves',
    ownerRole: 'VP Customer Success',
    createdDate: '2026-11-12',
    effectiveDate: '2027-01-01',
    priority: 'medium',
    status: 'approved',
    reason: 'Match competitive enterprise support benchmarks.',
    businessJustification: 'Unlocks $1.5M in upsell pipeline for Enterprise Plus tier.',
    confidentiality: 'Internal',
    affectedTeams: ['Customer Success', 'Engineering', 'Operations'],
    expectedOperationalChanges:
      '24/7 follow-the-sun escalation rota and automated PagerDuty routing.',
    stakeholderCount: 44,
    timeline: [
      {
        id: 't15',
        action: 'Approved',
        actor: 'Alexandra Chen',
        actorRole: 'Head of Operations',
        timestamp: '2026-11-12T17:00:00Z',
        statusAfter: 'approved',
      },
    ],
  },
  {
    id: 'DEC-2026-006',
    title: '4-Day Office Hybrid Mandate',
    description:
      'Proposal to require 4 days per week in-office attendance across all regional hubs.',
    category: 'People & HR',
    owner: 'Sandra Voss',
    ownerRole: 'HR Director',
    createdDate: '2026-11-08',
    effectiveDate: '2027-01-05',
    priority: 'high',
    status: 'rejected',
    reason: 'Increase in-person cross-team collaboration.',
    businessJustification: 'Hypothesis that co-location speeds up sprint delivery.',
    confidentiality: 'Internal',
    affectedTeams: ['People & HR', 'Engineering', 'Product', 'Operations'],
    expectedOperationalChanges: 'No operational changes — proposal rejected in favour of 2-day anchor schedule.',
    stakeholderCount: 210,
    timeline: [
      {
        id: 't16',
        action: 'Submitted for approval',
        actor: 'Sandra Voss',
        actorRole: 'HR Director',
        timestamp: '2026-11-08T10:00:00Z',
        statusAfter: 'pending_approval',
      },
      {
        id: 't17',
        action: 'Rejected by Executive Committee',
        actor: 'Sarah Mitchell',
        actorRole: 'CEO',
        timestamp: '2026-11-10T16:15:00Z',
        note: 'High attrition risk identified in engineering pulse survey.',
        statusAfter: 'rejected',
      },
    ],
  },
  {
    id: 'DEC-2026-005',
    title: 'Automated Invoice Reconciliation Rollout',
    description:
      'Deploy automated ERP reconciliation for vendor invoices under $10,000.',
    category: 'Finance',
    owner: 'Priya Kapoor',
    ownerRole: 'CFO',
    createdDate: '2026-11-04',
    effectiveDate: '2026-12-01',
    priority: 'low',
    status: 'draft',
    reason: 'Eliminate manual data entry during month-end close.',
    businessJustification: 'Saves 40 finance hours per month and reduces reconciliation errors.',
    confidentiality: 'Internal',
    affectedTeams: ['Finance', 'Operations'],
    expectedOperationalChanges: 'Updated AP approval thresholds and ERP webhook integration.',
    stakeholderCount: 16,
    timeline: [
      {
        id: 't18',
        action: 'Draft created',
        actor: 'Priya Kapoor',
        actorRole: 'CFO',
        timestamp: '2026-11-04T09:30:00Z',
        statusAfter: 'draft',
      },
    ],
  },
]
