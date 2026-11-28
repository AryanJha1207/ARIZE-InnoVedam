/**
 * RIPPLE My Tasks — Demonstration Data
 * --------------------------------------
 * Synthetic task records aligned with RIPPLE Decisions demo data.
 * Frontend-only simulation; not connected to any backend or hackathon dataset.
 */

export type TaskStatus = 'todo' | 'in_progress' | 'blocked' | 'completed'
export type TaskPriority = 'critical' | 'high' | 'medium' | 'low'
export type TaskCategory =
  | 'Infrastructure'
  | 'Operations'
  | 'Finance'
  | 'People & HR'
  | 'Product'
  | 'Go-to-Market'
  | 'Security & Compliance'

export interface TaskComment {
  id: string
  author: string
  authorRole: string
  content: string
  timestamp: string
}

export interface TaskRecord {
  id: string
  title: string
  description: string
  instructions: string
  linkedDecisionId: string
  linkedDecisionTitle: string
  category: TaskCategory
  assignedBy: string
  assignedByRole: string
  assignedDate: string
  dueDate: string
  status: TaskStatus
  priority: TaskPriority
  estimatedHours: number
  actualHours?: number
  tags: string[]
  comments: TaskComment[]
  completedDate?: string
  completedNote?: string
  attachments: { name: string; type: string; size: string }[]
}

export interface PersonalMetrics {
  totalAssigned: number
  completed: number
  inProgress: number
  overdue: number
  completionRate: number
  avgResponseHours: number
  decisionsContributed: number
  tasksThisMonth: number
}

// ─── Demonstration Records ────────────────────────────────────────────────────

export const DEMO_TASKS: TaskRecord[] = [
  // ── CRITICAL / OVERDUE ──────────────────────────────────────────────────────
  {
    id: 'TSK-2026-001',
    title: 'Migrate production databases to cloud infrastructure',
    description:
      'Execute the full database migration plan as part of the Q1 Cloud Infrastructure Overhaul decision. Ensure zero downtime using blue-green migration strategy.',
    instructions:
      '1. Validate backup integrity for all production schemas.\n2. Provision cloud database instances per the approved sizing document.\n3. Run parallel sync using the migration runbook (see attachments).\n4. Conduct load test at 150% peak traffic.\n5. Cut over and monitor for 72 hours.\n6. Decommission on-premise instances after sign-off.',
    linkedDecisionId: 'DEC-2026-014',
    linkedDecisionTitle: 'Q1 Cloud Infrastructure Overhaul',
    category: 'Infrastructure',
    assignedBy: 'Priya Sharma',
    assignedByRole: 'CTO',
    assignedDate: '2026-01-10',
    dueDate: '2026-01-20',
    status: 'in_progress',
    priority: 'critical',
    estimatedHours: 40,
    actualHours: 28,
    tags: ['migration', 'database', 'cloud', 'zero-downtime'],
    comments: [
      {
        id: 'CMT-001-1',
        author: 'Arjun Mehta',
        authorRole: 'DevOps Lead',
        content: 'Backup validation complete. All schemas verified. Proceeding to provisioning.',
        timestamp: '2026-01-12T09:30:00Z',
      },
      {
        id: 'CMT-001-2',
        author: 'Priya Sharma',
        authorRole: 'CTO',
        content: 'Make sure the load test covers the reporting module — it had issues last quarter.',
        timestamp: '2026-01-13T14:15:00Z',
      },
    ],
    attachments: [
      { name: 'migration-runbook-v3.pdf', type: 'PDF', size: '2.4 MB' },
      { name: 'db-sizing-document.xlsx', type: 'Excel', size: '840 KB' },
    ],
  },
  {
    id: 'TSK-2026-002',
    title: 'Update compliance documentation for GDPR data residency',
    description:
      'Review and update all data processing agreements and privacy notices to reflect the new cloud region data residency requirements approved under the Q1 Cloud Infrastructure Overhaul.',
    instructions:
      '1. Identify all DPAs referencing previous on-premise data locations.\n2. Coordinate with legal to update EU data residency clauses.\n3. Republish privacy notice on the customer portal.\n4. Notify existing enterprise clients via formal communication.\n5. File updated records with DPO.',
    linkedDecisionId: 'DEC-2026-014',
    linkedDecisionTitle: 'Q1 Cloud Infrastructure Overhaul',
    category: 'Security & Compliance',
    assignedBy: 'Priya Sharma',
    assignedByRole: 'CTO',
    assignedDate: '2026-01-10',
    dueDate: '2026-01-18',
    status: 'blocked',
    priority: 'critical',
    estimatedHours: 16,
    actualHours: 6,
    tags: ['compliance', 'GDPR', 'legal', 'documentation'],
    comments: [
      {
        id: 'CMT-002-1',
        author: 'Sneha Patel',
        authorRole: 'Compliance Officer',
        content: "Blocked \u2014 legal is waiting for the cloud vendor's EU DPA addendum. ETA: Jan 16.",
        timestamp: '2026-01-14T11:00:00Z',
      },
    ],
    attachments: [{ name: 'current-dpa-template.docx', type: 'Word', size: '320 KB' }],
  },

  // ── HIGH PRIORITY ───────────────────────────────────────────────────────────
  {
    id: 'TSK-2026-003',
    title: 'Conduct workforce impact assessment for restructuring',
    description:
      'Perform detailed impact assessment for the Regional Sales Team Restructuring decision, mapping affected employees to new reporting lines and identifying skill gaps.',
    instructions:
      '1. Pull current headcount report from HR system.\n2. Map each affected employee to proposed new structure.\n3. Identify skill gaps vs. new role requirements.\n4. Draft transition plan with proposed timelines.\n5. Present findings to HR leadership for review.',
    linkedDecisionId: 'DEC-2026-012',
    linkedDecisionTitle: 'Regional Sales Team Restructuring',
    category: 'People & HR',
    assignedBy: 'Rahul Verma',
    assignedByRole: 'VP People Operations',
    assignedDate: '2026-01-08',
    dueDate: '2026-01-22',
    status: 'in_progress',
    priority: 'high',
    estimatedHours: 24,
    actualHours: 14,
    tags: ['HR', 'restructuring', 'impact-assessment', 'workforce'],
    comments: [
      {
        id: 'CMT-003-1',
        author: 'Maya Krishnan',
        authorRole: 'HR Business Partner',
        content: 'Headcount data received. Starting role mapping today.',
        timestamp: '2026-01-15T08:45:00Z',
      },
    ],
    attachments: [
      { name: 'headcount-jan2026.xlsx', type: 'Excel', size: '1.1 MB' },
      { name: 'new-org-structure-draft.pptx', type: 'PowerPoint', size: '3.2 MB' },
    ],
  },
  {
    id: 'TSK-2026-004',
    title: 'Implement automated security scanning pipeline',
    description:
      'Configure and deploy SAST, DAST and dependency scanning across all production repositories as mandated by the Security Hardening Initiative decision.',
    instructions:
      '1. Select scanning tools per approved vendor list.\n2. Configure SAST in CI/CD for all repos.\n3. Schedule DAST scans against staging environments.\n4. Enable Dependabot/Renovate for dependency alerts.\n5. Create JIRA project for vulnerability tracking.\n6. Deliver initial scan report to CISO.',
    linkedDecisionId: 'DEC-2026-011',
    linkedDecisionTitle: 'Security Hardening Initiative',
    category: 'Security & Compliance',
    assignedBy: 'Karan Singh',
    assignedByRole: 'CISO',
    assignedDate: '2026-01-05',
    dueDate: '2026-01-25',
    status: 'in_progress',
    priority: 'high',
    estimatedHours: 32,
    actualHours: 20,
    tags: ['security', 'DevSecOps', 'scanning', 'CI/CD'],
    comments: [
      {
        id: 'CMT-004-1',
        author: 'Vikram Nair',
        authorRole: 'Security Engineer',
        content: 'SAST configured for 7 of 11 repos. DAST staging setup pending environment access.',
        timestamp: '2026-01-16T16:00:00Z',
      },
    ],
    attachments: [{ name: 'security-tool-evaluation.pdf', type: 'PDF', size: '1.8 MB' }],
  },

  // ── MEDIUM PRIORITY ─────────────────────────────────────────────────────────
  {
    id: 'TSK-2026-005',
    title: 'Develop Q1 digital marketing campaign materials',
    description:
      'Create all creative and copy assets for the Q1 Product Launch Go-to-Market campaign as approved by leadership.',
    instructions:
      '1. Brief creative agency on campaign theme.\n2. Develop landing page copy and visual design.\n3. Produce email sequence (5 emails: awareness → conversion).\n4. Create social media asset kit (LinkedIn, Twitter, YouTube thumbnails).\n5. Review cycle with Brand and Legal.\n6. Publish to campaign calendar.',
    linkedDecisionId: 'DEC-2026-007',
    linkedDecisionTitle: 'Q1 Product Launch Go-to-Market Strategy',
    category: 'Go-to-Market',
    assignedBy: 'Ananya Iyer',
    assignedByRole: 'CMO',
    assignedDate: '2026-01-12',
    dueDate: '2026-01-28',
    status: 'todo',
    priority: 'medium',
    estimatedHours: 48,
    tags: ['marketing', 'campaign', 'creative', 'launch'],
    comments: [],
    attachments: [
      { name: 'campaign-brief.pdf', type: 'PDF', size: '640 KB' },
      { name: 'brand-guidelines-2026.pdf', type: 'PDF', size: '5.4 MB' },
    ],
  },
  {
    id: 'TSK-2026-006',
    title: 'Set up partner enablement portal',
    description:
      'Configure and populate the partner enablement portal with GTM resources, product training materials and co-selling guides aligned to the Q1 Product Launch decision.',
    instructions:
      '1. Provision partner portal environment.\n2. Upload product collateral and pricing sheets.\n3. Create training module structure.\n4. Invite initial 12 priority partners.\n5. Collect feedback via survey after first week.',
    linkedDecisionId: 'DEC-2026-007',
    linkedDecisionTitle: 'Q1 Product Launch Go-to-Market Strategy',
    category: 'Go-to-Market',
    assignedBy: 'Ananya Iyer',
    assignedByRole: 'CMO',
    assignedDate: '2026-01-12',
    dueDate: '2026-01-30',
    status: 'todo',
    priority: 'medium',
    estimatedHours: 20,
    tags: ['partners', 'enablement', 'portal', 'GTM'],
    comments: [],
    attachments: [],
  },

  // ── LOW PRIORITY ────────────────────────────────────────────────────────────
  {
    id: 'TSK-2026-007',
    title: 'Archive legacy on-premise server documentation',
    description:
      'Following cloud migration completion, archive all legacy server documentation, runbooks and configurations in the knowledge base.',
    instructions:
      '1. Collect all legacy runbooks from Confluence.\n2. Tag and archive in /archive/legacy-infra.\n3. Update README to point to new cloud docs.\n4. Notify team leads of archival completion.',
    linkedDecisionId: 'DEC-2026-014',
    linkedDecisionTitle: 'Q1 Cloud Infrastructure Overhaul',
    category: 'Infrastructure',
    assignedBy: 'Priya Sharma',
    assignedByRole: 'CTO',
    assignedDate: '2026-01-10',
    dueDate: '2026-02-10',
    status: 'todo',
    priority: 'low',
    estimatedHours: 8,
    tags: ['documentation', 'archival', 'knowledge-base'],
    comments: [],
    attachments: [],
  },

  // ── COMPLETED ───────────────────────────────────────────────────────────────
  {
    id: 'TSK-2026-008',
    title: 'Acknowledge Security Hardening Initiative policy update',
    description:
      'Review and formally acknowledge the updated security policies published as part of the Security Hardening Initiative.',
    instructions: '1. Read the updated AUP and Security Policy v4.\n2. Complete the online acknowledgement form.\n3. Store confirmation receipt.',
    linkedDecisionId: 'DEC-2026-011',
    linkedDecisionTitle: 'Security Hardening Initiative',
    category: 'Security & Compliance',
    assignedBy: 'Karan Singh',
    assignedByRole: 'CISO',
    assignedDate: '2026-01-05',
    dueDate: '2026-01-10',
    status: 'completed',
    priority: 'high',
    estimatedHours: 1,
    actualHours: 1,
    tags: ['policy', 'acknowledgement', 'security'],
    comments: [],
    attachments: [{ name: 'security-policy-v4.pdf', type: 'PDF', size: '1.2 MB' }],
    completedDate: '2026-01-09',
    completedNote: 'Policy reviewed and acknowledgement form submitted via HR portal.',
  },
  {
    id: 'TSK-2026-009',
    title: 'Complete sales territory realignment mapping',
    description:
      'Map all current accounts to the new regional territory boundaries defined in the Regional Sales Team Restructuring decision.',
    instructions:
      '1. Export CRM account data with current territory assignments.\n2. Apply new region boundaries to each account.\n3. Identify conflicts and escalate.\n4. Import clean mapping back to CRM.',
    linkedDecisionId: 'DEC-2026-012',
    linkedDecisionTitle: 'Regional Sales Team Restructuring',
    category: 'Operations',
    assignedBy: 'Rahul Verma',
    assignedByRole: 'VP People Operations',
    assignedDate: '2026-01-08',
    dueDate: '2026-01-15',
    status: 'completed',
    priority: 'high',
    estimatedHours: 12,
    actualHours: 10,
    tags: ['CRM', 'territory', 'sales', 'operations'],
    comments: [
      {
        id: 'CMT-009-1',
        author: 'Dev Kapoor',
        authorRole: 'Sales Operations Analyst',
        content: 'All 847 accounts successfully remapped. 3 conflicts escalated and resolved with regional managers.',
        timestamp: '2026-01-14T17:30:00Z',
      },
    ],
    attachments: [{ name: 'territory-mapping-final.xlsx', type: 'Excel', size: '2.1 MB' }],
    completedDate: '2026-01-14',
    completedNote: '847 accounts remapped. 3 conflicts resolved. CRM updated.',
  },
  {
    id: 'TSK-2026-010',
    title: 'Prepare budget reforecast for Q1 marketing spend',
    description:
      'Reforecast Q1 marketing budget allocations following the approval of the Q1 Product Launch Go-to-Market Strategy decision, adding new campaign line items.',
    instructions:
      '1. Pull current Q1 budget vs. actuals from Finance.\n2. Add new campaign and partner enablement line items.\n3. Submit reforecast to Finance Controller by Jan 10.',
    linkedDecisionId: 'DEC-2026-007',
    linkedDecisionTitle: 'Q1 Product Launch Go-to-Market Strategy',
    category: 'Finance',
    assignedBy: 'Ananya Iyer',
    assignedByRole: 'CMO',
    assignedDate: '2026-01-05',
    dueDate: '2026-01-10',
    status: 'completed',
    priority: 'medium',
    estimatedHours: 6,
    actualHours: 5,
    tags: ['budget', 'finance', 'reforecast'],
    comments: [],
    attachments: [{ name: 'q1-budget-reforecast.xlsx', type: 'Excel', size: '760 KB' }],
    completedDate: '2026-01-09',
    completedNote: 'Reforecast submitted and approved by Finance Controller.',
  },
]

export const DEMO_PERSONAL_METRICS: PersonalMetrics = {
  totalAssigned: 10,
  completed: 3,
  inProgress: 2,
  overdue: 2,
  completionRate: 71,
  avgResponseHours: 4.2,
  decisionsContributed: 4,
  tasksThisMonth: 10,
}

// ─── Helper constants ─────────────────────────────────────────────────────────

export const COLUMN_LABELS: Record<TaskStatus, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  blocked: 'Blocked',
  completed: 'Completed',
}

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
}

export const TASK_CATEGORIES: TaskCategory[] = [
  'Infrastructure',
  'Operations',
  'Finance',
  'People & HR',
  'Product',
  'Go-to-Market',
  'Security & Compliance',
]
