/**
 * RIPPLE Audit History & Activity Tracking — Demonstration Data
 * -------------------------------------------------------------
 * Synthetic chronological audit trail aligned with RIPPLE Decisions,
 * Employees, Tasks, and Access Control demonstration records.
 */

export type AuditCategory =
  | 'Decisions'
  | 'Impact Analysis'
  | 'Notifications'
  | 'Tasks'
  | 'Employees & Teams'
  | 'Access Control'
  | 'Confidentiality'
  | 'System Activity'

export type AuditSeverity = 'critical' | 'high' | 'medium' | 'low'
export type AuditOutcome = 'success' | 'failure' | 'warning'

export interface RelatedEntity {
  type: 'decision' | 'employee' | 'team' | 'task' | 'policy' | 'role' | 'system'
  id: string
  name: string
  route?: string
}

export interface DecisionLifecycleStep {
  step: string
  timestamp: string
  actor: string
  note: string
  completed: boolean
}

export interface AuditEventRecord {
  id: string
  title: string
  category: AuditCategory
  eventType: string
  actor: string
  actorRole: string
  actorId: string
  timestamp: string
  relatedEntity: RelatedEntity
  shortDescription: string
  fullDescription: string
  action: string
  previousValue?: string
  newValue?: string
  outcome: AuditOutcome
  severity: AuditSeverity
  ipAddress: string
  lifecycleSteps?: DecisionLifecycleStep[]
}

export const AUDIT_CATEGORIES: AuditCategory[] = [
  'Decisions',
  'Impact Analysis',
  'Notifications',
  'Tasks',
  'Employees & Teams',
  'Access Control',
  'Confidentiality',
  'System Activity',
]

export const DEMO_AUDIT_EVENTS: AuditEventRecord[] = [
  // ── REVERSAL EVENT (Critical) ──
  {
    id: 'AUD-2026-018',
    title: 'Decision Reversed: Vendor Contract Termination — Infra',
    category: 'Decisions',
    eventType: 'decision_reversed',
    actor: 'Sarah Mitchell',
    actorRole: 'CEO',
    actorId: 'E000',
    timestamp: '2026-01-22T14:30:00Z',
    relatedEntity: {
      type: 'decision',
      id: 'DEC-2026-009',
      name: 'Vendor Contract Termination — Infra',
      route: '/decisions?decision=DEC-2026-009',
    },
    shortDescription: 'Executive reversal executed following operational continuity concerns during vendor offboarding.',
    fullDescription: 'CEO Sarah Mitchell and CTO Priya Kapoor executed a formal decision rollback for DEC-2026-009. Automated R5 compensation procedures withdrew active downstream work items and broadcasted immediate recall notifications across Infrastructure and Legal.',
    action: 'Executive Decision Reversal (R5 Procedure)',
    previousValue: 'Status: Approved (Active)',
    newValue: 'Status: Reversed (Compensated)',
    outcome: 'warning',
    severity: 'critical',
    ipAddress: '10.0.1.15 (Corporate Gateway)',
    lifecycleSteps: [
      { step: 'Charter Created', timestamp: '2026-01-02 09:00', actor: 'Priya Kapoor', note: 'Initial proposal for infra vendor contract termination', completed: true },
      { step: 'Submitted for Review', timestamp: '2026-01-05 11:30', actor: 'Priya Kapoor', note: 'Formal charter submitted to Executive Committee', completed: true },
      { step: 'Executive Approval', timestamp: '2026-01-08 16:00', actor: 'Sarah Mitchell', note: 'Approved with transition notice period', completed: true },
      { step: 'Notifications Dispatched', timestamp: '2026-01-08 16:05', actor: 'System', note: '42 notifications delivered to Engineering & Legal staff', completed: true },
      { step: 'Decision Reversed', timestamp: '2026-01-22 14:30', actor: 'Sarah Mitchell', note: 'Reversal confirmed to preserve infrastructure continuity', completed: true },
    ],
  },

  // ── ACCESS DENIED (Critical) ──
  {
    id: 'AUD-2026-017',
    title: 'Access Denied: Highly Confidential Charter View Attempt',
    category: 'Access Control',
    eventType: 'access_denied',
    actor: 'Dev Kapoor',
    actorRole: 'Sales Operations Analyst',
    actorId: 'E041',
    timestamp: '2026-01-22T11:15:22Z',
    relatedEntity: {
      type: 'decision',
      id: 'DEC-2026-012',
      name: 'Budget Reallocation 2026',
      route: '/decisions?decision=DEC-2026-012',
    },
    shortDescription: 'Unauthorized inspection attempt blocked by zero-leakage confidentiality boundary.',
    fullDescription: 'User Dev Kapoor (Clearance: Internal) attempted to access unredacted strategic rationale for DEC-2026-012 (Classification: Highly Confidential). Request was immediately rejected by the access evaluation pipeline and flagged for compliance review.',
    action: 'Access Evaluation Enforcement',
    previousValue: 'Viewer Clearance: Internal (Rank 2)',
    newValue: 'Required Clearance: Restricted (Rank 4) — ACCESS BLOCKED',
    outcome: 'failure',
    severity: 'critical',
    ipAddress: '192.168.4.112 (VPN Endpoint)',
  },

  // ── DECISION APPROVED (High) ──
  {
    id: 'AUD-2026-016',
    title: 'Decision Approved: Cloud Migration Strategy Q1 2026',
    category: 'Decisions',
    eventType: 'decision_approved',
    actor: 'Sarah Mitchell',
    actorRole: 'CEO',
    actorId: 'E000',
    timestamp: '2026-01-20T17:45:00Z',
    relatedEntity: {
      type: 'decision',
      id: 'DEC-2026-014',
      name: 'Cloud Migration Strategy Q1 2026',
      route: '/decisions?decision=DEC-2026-014',
    },
    shortDescription: 'Executive approval authorized distributed DB migration and cloud VPC deployment.',
    fullDescription: 'Decision charter DEC-2026-014 was ratified by Sarah Mitchell. Automated impact propagation generated 18 downstream task allocations across Cloud & Infrastructure and Platform Engineering teams.',
    action: 'Executive Approval Ratification',
    previousValue: 'Status: Pending Approval',
    newValue: 'Status: Approved',
    outcome: 'success',
    severity: 'high',
    ipAddress: '10.0.1.15 (Corporate Gateway)',
    lifecycleSteps: [
      { step: 'Charter Created', timestamp: '2026-01-10 10:15', actor: 'Priya Kapoor', note: 'Created proposal for cloud DB cutover', completed: true },
      { step: 'Submitted for Review', timestamp: '2026-01-14 14:00', actor: 'Priya Kapoor', note: 'Risk and budget analysis attached', completed: true },
      { step: 'Executive Approval', timestamp: '2026-01-20 17:45', actor: 'Sarah Mitchell', note: 'Ratified with zero-downtime condition', completed: true },
      { step: 'Notifications Dispatched', timestamp: '2026-01-20 17:46', actor: 'System', note: 'Broadcasting to 28 affected stakeholders', completed: true },
    ],
  },

  // ── CONFIDENTIALITY POLICY UPDATED (High) ──
  {
    id: 'AUD-2026-015',
    title: 'Confidentiality Policy Modified: Multi-Hop Masking',
    category: 'Confidentiality',
    eventType: 'policy_updated',
    actor: 'Karan Singh',
    actorRole: 'CISO',
    actorId: 'E080',
    timestamp: '2026-01-20T14:20:00Z',
    relatedEntity: {
      type: 'policy',
      id: 'POL-002',
      name: 'Zero-Leakage Multi-Hop Graph Policy',
      route: '/access-control',
    },
    shortDescription: 'Redaction threshold tightened for indirect pass-through closed work items.',
    fullDescription: 'CISO Karan Singh updated disclosure policy POL-002 to automatically conceal deliverable titles for non-confidential viewers when multi-hop dependency depth exceeds 2 nodes.',
    action: 'Policy Rule Parameter Adjustment',
    previousValue: 'Multi-Hop Masking: Depth > 3',
    newValue: 'Multi-Hop Masking: Depth > 1 (Strict Zero-Leakage)',
    outcome: 'success',
    severity: 'high',
    ipAddress: '10.0.8.20 (Security Console)',
  },

  // ── ROLE REASSIGNED (Medium) ──
  {
    id: 'AUD-2026-014',
    title: 'User Role Reassigned: Arjun Mehta',
    category: 'Access Control',
    eventType: 'role_changed',
    actor: 'Karan Singh',
    actorRole: 'CISO',
    actorId: 'E080',
    timestamp: '2026-01-19T16:10:00Z',
    relatedEntity: {
      type: 'employee',
      id: 'E011',
      name: 'Arjun Mehta',
      route: '/employees',
    },
    shortDescription: 'Role elevated from Team Lead to Decision Owner for cloud migration leadership.',
    fullDescription: 'Administrator Karan Singh modified role grants for Arjun Mehta to support autonomous proposal authoring during the Q1 Cloud Infrastructure Overhaul execution.',
    action: 'RBAC Role Reassignment',
    previousValue: 'Role: Team Lead (ROLE-TEAM-LEAD)',
    newValue: 'Role: Decision Owner (ROLE-DEC-OWNER)',
    outcome: 'success',
    severity: 'medium',
    ipAddress: '10.0.8.20 (Security Console)',
  },

  // ── TASK COMPLETED (Low) ──
  {
    id: 'AUD-2026-013',
    title: 'Operational Task Completed: Sales Territory Mapping',
    category: 'Tasks',
    eventType: 'task_completed',
    actor: 'Dev Kapoor',
    actorRole: 'Sales Operations Analyst',
    actorId: 'E041',
    timestamp: '2026-01-19T13:40:00Z',
    relatedEntity: {
      type: 'task',
      id: 'TSK-2026-009',
      name: 'Sales territory realignment mapping',
      route: '/my-tasks?task=TSK-2026-009',
    },
    shortDescription: '847 customer accounts remapped into new regional boundaries.',
    fullDescription: 'Dev Kapoor completed task TSK-2026-009 and logged 10 hours of operational execution. 3 territory boundary conflicts were resolved with regional sales managers.',
    action: 'Task Status Transition',
    previousValue: 'Status: In Progress',
    newValue: 'Status: Completed',
    outcome: 'success',
    severity: 'low',
    ipAddress: '192.168.4.112 (VPN Endpoint)',
  },

  // ── TEAM MEMBERSHIP CHANGED (Medium) ──
  {
    id: 'AUD-2026-012',
    title: 'Team Membership Assigned: Zack Foster',
    category: 'Employees & Teams',
    eventType: 'team_assignment',
    actor: 'Priya Kapoor',
    actorRole: 'CTO',
    actorId: 'E010',
    timestamp: '2026-01-18T15:25:00Z',
    relatedEntity: {
      type: 'team',
      id: 'TM-ENG-01',
      name: 'Cloud & Infrastructure',
      route: '/employees',
    },
    shortDescription: 'Incoming engineer Zack Foster allocated to Cloud & Infrastructure team.',
    fullDescription: 'CTO Priya Kapoor completed team allocation for Solutions Architect Zack Foster, moving his organizational assignment from Unassigned to TM-ENG-01 roster.',
    action: 'Team Roster Reallocation',
    previousValue: 'Team: Unassigned (TM-UNASSIGNED)',
    newValue: 'Team: Cloud & Infrastructure (TM-ENG-01)',
    outcome: 'success',
    severity: 'medium',
    ipAddress: '10.0.2.14 (CTO Workstation)',
  },

  // ── NOTIFICATION ACKNOWLEDGED (Low) ──
  {
    id: 'AUD-2026-011',
    title: 'Policy Acknowledged: Security Hardening Initiative',
    category: 'Notifications',
    eventType: 'notification_acknowledged',
    actor: 'Arjun Mehta',
    actorRole: 'Lead DevOps Engineer',
    actorId: 'E011',
    timestamp: '2026-01-18T10:05:00Z',
    relatedEntity: {
      type: 'decision',
      id: 'DEC-2026-011',
      name: 'Security Hardening Initiative',
      route: '/notifications',
    },
    shortDescription: 'Formal compliance receipt logged for mandatory SAST/DAST policy mandate.',
    fullDescription: 'Arjun Mehta signed and verified the electronic policy acknowledgement for updated security gating rules mandated under DEC-2026-011.',
    action: 'Compliance Acknowledgement Receipt',
    previousValue: 'Status: Pending Acknowledgement',
    newValue: 'Status: Acknowledged',
    outcome: 'success',
    severity: 'low',
    ipAddress: '10.0.3.45 (DevOps Bastion)',
  },

  // ── TASK ASSIGNED (Medium) ──
  {
    id: 'AUD-2026-010',
    title: 'Task Assigned: Production Database Migration',
    category: 'Tasks',
    eventType: 'task_assigned',
    actor: 'Priya Kapoor',
    actorRole: 'CTO',
    actorId: 'E010',
    timestamp: '2026-01-17T16:50:00Z',
    relatedEntity: {
      type: 'task',
      id: 'TSK-2026-001',
      name: 'Migrate production databases to cloud infrastructure',
      route: '/my-tasks?task=TSK-2026-001',
    },
    shortDescription: 'High-priority 40h effort task assigned to DevOps Lead Arjun Mehta.',
    fullDescription: 'CTO Priya Kapoor generated operational execution task TSK-2026-001 linked to DEC-2026-014, designating Arjun Mehta as primary technical driver.',
    action: 'Task Generation & Delegation',
    previousValue: 'Assignee: Unassigned',
    newValue: 'Assignee: Arjun Mehta (E011)',
    outcome: 'success',
    severity: 'medium',
    ipAddress: '10.0.2.14 (CTO Workstation)',
  },

  // ── IMPACT GRAPH GENERATED (Low) ──
  {
    id: 'AUD-2026-009',
    title: 'Impact Analysis Graph Computed: DEC-2026-014',
    category: 'Impact Analysis',
    eventType: 'graph_computed',
    actor: 'System',
    actorRole: 'Propagation Engine',
    actorId: 'SYS',
    timestamp: '2026-01-17T11:20:00Z',
    relatedEntity: {
      type: 'decision',
      id: 'DEC-2026-014',
      name: 'Cloud Migration Strategy Q1 2026',
      route: '/impact-explorer?decision=DEC-2026-014',
    },
    shortDescription: 'Multi-hop graph traversal resolved 4 teams, 14 work items, and 28 individuals.',
    fullDescription: 'Automated dependency graph engine executed BFS traversal starting from root node W080. Traversal identified 2 direct impacts, 7 indirect dependencies, and 0 cyclical deadlock faults.',
    action: 'Automated Graph Topology Resolution',
    previousValue: 'Graph State: Uncalculated',
    newValue: 'Graph State: Active Topology (14 Nodes, 18 Edges)',
    outcome: 'success',
    severity: 'low',
    ipAddress: '127.0.0.1 (Local Background Service)',
  },

  // ── EMPLOYEE ADDED (Medium) ──
  {
    id: 'AUD-2026-008',
    title: 'Employee Provisioned: Naveen Rao',
    category: 'Employees & Teams',
    eventType: 'employee_created',
    actor: 'Alexandra Chen',
    actorRole: 'VP People',
    actorId: 'E030',
    timestamp: '2026-01-16T14:15:00Z',
    relatedEntity: {
      type: 'employee',
      id: 'E100',
      name: 'Naveen Rao',
      route: '/employees',
    },
    shortDescription: 'New engineering hire provisioned with Internal clearance.',
    fullDescription: 'Alexandra Chen added Naveen Rao as Staff AI Engineer in Engineering department. Role initialized as Specialist with standard internal platform permissions.',
    action: 'Personnel Identity Provisioning',
    previousValue: 'Status: Unregistered',
    newValue: 'Status: Active (Clearance: Internal)',
    outcome: 'success',
    severity: 'medium',
    ipAddress: '10.0.5.12 (HR Management Terminal)',
  },

  // ── CUSTOM ROLE CREATED (High) ──
  {
    id: 'AUD-2026-007',
    title: 'Custom Role Formed: Security & Compliance Lead',
    category: 'Access Control',
    eventType: 'role_created',
    actor: 'Karan Singh',
    actorRole: 'CISO',
    actorId: 'E080',
    timestamp: '2026-01-15T09:45:00Z',
    relatedEntity: {
      type: 'role',
      id: 'ROLE-SECURITY-LEAD',
      name: 'Security & Compliance Lead',
      route: '/access-control',
    },
    shortDescription: 'Specialized governance role created with zero-leakage policy administration grants.',
    fullDescription: 'Karan Singh created role ROLE-SECURITY-LEAD granting permissions for decisions viewing, indirect impact graph inspection, and privacy policy configuration.',
    action: 'RBAC Custom Role Creation',
    previousValue: 'Role: Non-existent',
    newValue: 'Role: Active (11 Permissions Granted)',
    outcome: 'success',
    severity: 'high',
    ipAddress: '10.0.8.20 (Security Console)',
  },

  // ── DECISION SUBMITTED (Medium) ──
  {
    id: 'AUD-2026-006',
    title: 'Decision Submitted for Approval: DEC-2026-014',
    category: 'Decisions',
    eventType: 'decision_submitted',
    actor: 'Priya Kapoor',
    actorRole: 'CTO',
    actorId: 'E010',
    timestamp: '2026-01-14T14:00:00Z',
    relatedEntity: {
      type: 'decision',
      id: 'DEC-2026-014',
      name: 'Cloud Migration Strategy Q1 2026',
      route: '/decisions?decision=DEC-2026-014',
    },
    shortDescription: 'Proposal charter submitted to CEO Sarah Mitchell for executive ratification.',
    fullDescription: 'Priya Kapoor finalized draft specifications for cloud database migration and submitted the charter to the Executive Committee for formal authorization.',
    action: 'Lifecycle State Transition',
    previousValue: 'Status: Draft',
    newValue: 'Status: Pending Approval',
    outcome: 'success',
    severity: 'medium',
    ipAddress: '10.0.2.14 (CTO Workstation)',
  },

  // ── DECISION CREATED (Low) ──
  {
    id: 'AUD-2026-005',
    title: 'Decision Proposal Drafted: DEC-2026-014',
    category: 'Decisions',
    eventType: 'decision_created',
    actor: 'Priya Kapoor',
    actorRole: 'CTO',
    actorId: 'E010',
    timestamp: '2026-01-10T10:15:00Z',
    relatedEntity: {
      type: 'decision',
      id: 'DEC-2026-014',
      name: 'Cloud Migration Strategy Q1 2026',
      route: '/decisions?decision=DEC-2026-014',
    },
    shortDescription: 'Initial draft charter drafted with proposed effective cutover date of 2026-02-01.',
    fullDescription: 'Initial decision charter DEC-2026-014 authored by Priya Kapoor. Target infrastructure components: relational cluster schemas, VPC interconnects, and blue-green load testing.',
    action: 'Decision Charter Creation',
    previousValue: 'None (Initial Draft)',
    newValue: 'Charter ID: DEC-2026-014',
    outcome: 'success',
    severity: 'low',
    ipAddress: '10.0.2.14 (CTO Workstation)',
  },

  // ── DECISION APPROVED (High) ──
  {
    id: 'AUD-2026-004',
    title: 'Decision Approved: Security Hardening Initiative',
    category: 'Decisions',
    eventType: 'decision_approved',
    actor: 'Sarah Mitchell',
    actorRole: 'CEO',
    actorId: 'E000',
    timestamp: '2026-01-08T18:00:00Z',
    relatedEntity: {
      type: 'decision',
      id: 'DEC-2026-011',
      name: 'Security Hardening Initiative',
      route: '/decisions?decision=DEC-2026-011',
    },
    shortDescription: 'Executive mandate enacted requiring automated vulnerability scanning.',
    fullDescription: 'Sarah Mitchell authorized CISO Karan Singh\'s security hardening initiative across all production repositories. Work item W090 added to CI/CD pipelines.',
    action: 'Executive Approval Ratification',
    previousValue: 'Status: Pending Approval',
    newValue: 'Status: Approved',
    outcome: 'success',
    severity: 'high',
    ipAddress: '10.0.1.15 (Corporate Gateway)',
  },

  // ── SCHEDULED INTEGRITY SCAN (Low) ──
  {
    id: 'AUD-2026-003',
    title: 'Scheduled Audit Trail Consistency Verification',
    category: 'System Activity',
    eventType: 'system_audit_scan',
    actor: 'System',
    actorRole: 'Automated Integrity Watcher',
    actorId: 'SYS',
    timestamp: '2026-01-07T04:00:00Z',
    relatedEntity: {
      type: 'system',
      id: 'SYS-AUD-SCAN',
      name: 'Platform Consistency Watcher',
    },
    shortDescription: 'Automated verification validated chronological integrity of 1,240 event logs.',
    fullDescription: 'Daily scheduled background watcher verified sequence monotonicity, timestamp continuity, and cross-reference integrity between decisions and audit events.',
    action: 'Background Consistency Audit',
    previousValue: 'Scan Status: Idle',
    newValue: 'Scan Status: 100% Sequence Validated',
    outcome: 'success',
    severity: 'low',
    ipAddress: '127.0.0.1 (Local Background Service)',
  },

  // ── POLICY CREATED (High) ──
  {
    id: 'AUD-2026-002',
    title: 'Confidentiality Policy Formed: Restructuring Redaction',
    category: 'Confidentiality',
    eventType: 'policy_created',
    actor: 'Alexandra Chen',
    actorRole: 'VP People',
    actorId: 'E030',
    timestamp: '2026-01-05T11:20:00Z',
    relatedEntity: {
      type: 'policy',
      id: 'POL-001',
      name: 'Executive Restructuring Redaction',
      route: '/access-control',
    },
    shortDescription: 'Redaction rule established for organizational compensation adjustments.',
    fullDescription: 'Alexandra Chen published disclosure policy POL-001 establishing mandatory masking for personnel restructuring decisions classified as Highly Confidential.',
    action: 'Disclosure Policy Deployment',
    previousValue: 'None',
    newValue: 'Policy: POL-001 (Highly Confidential)',
    outcome: 'success',
    severity: 'high',
    ipAddress: '10.0.5.12 (HR Management Terminal)',
  },

  // ── ACCOUNT PROVISIONED (Low) ──
  {
    id: 'AUD-2026-001',
    title: 'Workspace Initialized: RIPPLE Intelligence Platform',
    category: 'System Activity',
    eventType: 'workspace_initialized',
    actor: 'Sarah Mitchell',
    actorRole: 'CEO',
    actorId: 'E000',
    timestamp: '2026-01-01T08:00:00Z',
    relatedEntity: {
      type: 'system',
      id: 'SYS-INIT',
      name: 'RIPPLE Core Workspace',
    },
    shortDescription: 'Enterprise workspace initialized with baseline organizational hierarchy.',
    fullDescription: 'Sarah Mitchell provisioned the primary RIPPLE tenant for INNOVEDAM 2026, seeding default roles, departments, and baseline governance boundaries.',
    action: 'Tenant Bootstrap',
    previousValue: 'State: Unconfigured',
    newValue: 'State: Online & Operational',
    outcome: 'success',
    severity: 'low',
    ipAddress: '10.0.1.15 (Corporate Gateway)',
  },
]
