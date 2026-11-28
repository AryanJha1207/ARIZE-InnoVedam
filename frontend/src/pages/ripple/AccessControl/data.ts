/**
 * RIPPLE Access Control & Confidentiality — Demonstration Data
 * -------------------------------------------------------------
 * Synthetic permission sets, enterprise roles, and confidentiality policies.
 * Synchronized with RIPPLE Employees & Decisions demo records.
 */

export type PermissionCategory =
  | 'Decisions'
  | 'Impact Explorer'
  | 'Notifications and Tasks'
  | 'Employees and Teams'
  | 'Administration'

export interface PermissionDefinition {
  key: string
  label: string
  description: string
  category: PermissionCategory
}

export const PERMISSION_DEFINITIONS: PermissionDefinition[] = [
  // ── Decisions ──
  { key: 'decisions:view', label: 'View decisions', description: 'Read decision charters within clearance boundary', category: 'Decisions' },
  { key: 'decisions:create', label: 'Create decisions', description: 'Draft new business decisions and proposal charters', category: 'Decisions' },
  { key: 'decisions:edit', label: 'Edit decisions', description: 'Modify draft decisions before final approval', category: 'Decisions' },
  { key: 'decisions:approve', label: 'Approve decisions', description: 'Authorize and activate business decisions into production', category: 'Decisions' },
  { key: 'decisions:reverse', label: 'Reverse decisions', description: 'Execute downstream decision rollbacks and R5 reversals', category: 'Decisions' },

  // ── Impact Explorer ──
  { key: 'impact:view', label: 'View impact analysis', description: 'Access organizational ripple graphs and affected work items', category: 'Impact Explorer' },
  { key: 'impact:direct', label: 'View direct impacts', description: 'Inspect tier-1 directly affected deliverables and dependencies', category: 'Impact Explorer' },
  { key: 'impact:indirect', label: 'View indirect impacts', description: 'Inspect multi-hop downstream cascading team consequences', category: 'Impact Explorer' },
  { key: 'impact:employee_details', label: 'View employee-level details', description: 'View specific individuals assigned to impacted responsibilities', category: 'Impact Explorer' },

  // ── Notifications and Tasks ──
  { key: 'notif:view', label: 'View notifications', description: 'Receive decision announcements and policy updates', category: 'Notifications and Tasks' },
  { key: 'notif:manage', label: 'Manage notifications', description: 'Broadcast notices and broadcast reversal alerts', category: 'Notifications and Tasks' },
  { key: 'tasks:view', label: 'View assigned tasks', description: 'Access personal and team task boards', category: 'Notifications and Tasks' },
  { key: 'tasks:manage', label: 'Manage tasks', description: 'Assign, reassign, and transition operational tasks', category: 'Notifications and Tasks' },

  // ── Employees and Teams ──
  { key: 'org:view_employees', label: 'View employees', description: 'Browse organizational directory and job profiles', category: 'Employees and Teams' },
  { key: 'org:manage_employees', label: 'Manage employees', description: 'Create, update, and manage employee records', category: 'Employees and Teams' },
  { key: 'org:view_teams', label: 'View teams', description: 'View team charters, rosters, and leadership assignments', category: 'Employees and Teams' },
  { key: 'org:manage_teams', label: 'Manage teams', description: 'Form teams, alter reporting lines, and reallocate personnel', category: 'Employees and Teams' },

  // ── Administration ──
  { key: 'admin:roles', label: 'Manage roles', description: 'Create and modify role profiles and role assignments', category: 'Administration' },
  { key: 'admin:permissions', label: 'Manage permissions', description: 'Assign granular permission grants to custom roles', category: 'Administration' },
  { key: 'admin:audit', label: 'View audit history', description: 'Inspect immutable decision logs and security audit traces', category: 'Administration' },
  { key: 'admin:settings', label: 'Manage workspace settings', description: 'Configure organizational domains, themes, and integrations', category: 'Administration' },
]

export const ALL_PERMISSION_KEYS = PERMISSION_DEFINITIONS.map((p) => p.key)

export type AccessLevel = 'Full System' | 'Executive Access' | 'Management' | 'Standard' | 'Auditor' | 'Custom'

export interface RoleRecord {
  id: string
  name: string
  description: string
  isSystem: boolean
  accessLevel: AccessLevel
  status: 'active' | 'archived'
  permissions: string[]
}

export const INITIAL_ROLES: RoleRecord[] = [
  {
    id: 'ROLE-ADMIN',
    name: 'Administrator',
    description: 'Unrestricted system oversight: manages workspace settings, global roles, permissions, and security policies.',
    isSystem: true,
    accessLevel: 'Full System',
    status: 'active',
    permissions: [...ALL_PERMISSION_KEYS],
  },
  {
    id: 'ROLE-EXEC',
    name: 'Executive',
    description: 'C-Suite leadership: authorizes decisions, initiates strategic rollbacks, and views complete impact graph ripple effects.',
    isSystem: true,
    accessLevel: 'Executive Access',
    status: 'active',
    permissions: [
      'decisions:view', 'decisions:create', 'decisions:edit', 'decisions:approve', 'decisions:reverse',
      'impact:view', 'impact:direct', 'impact:indirect', 'impact:employee_details',
      'notif:view', 'notif:manage', 'tasks:view', 'tasks:manage',
      'org:view_employees', 'org:view_teams',
      'admin:audit',
    ],
  },
  {
    id: 'ROLE-DEC-OWNER',
    name: 'Decision Owner',
    description: 'Senior managers and program leads drafting proposals, reviewing stakeholder impacts, and executing team assignments.',
    isSystem: true,
    accessLevel: 'Management',
    status: 'active',
    permissions: [
      'decisions:view', 'decisions:create', 'decisions:edit',
      'impact:view', 'impact:direct', 'impact:indirect', 'impact:employee_details',
      'notif:view', 'tasks:view', 'tasks:manage',
      'org:view_employees', 'org:view_teams',
    ],
  },
  {
    id: 'ROLE-TEAM-LEAD',
    name: 'Team Lead',
    description: 'Departmental leads monitoring team workloads, managing assigned deliverables, and acknowledging decision mandates.',
    isSystem: true,
    accessLevel: 'Management',
    status: 'active',
    permissions: [
      'decisions:view',
      'impact:view', 'impact:direct',
      'notif:view', 'tasks:view', 'tasks:manage',
      'org:view_employees', 'org:view_teams',
    ],
  },
  {
    id: 'ROLE-EMPLOYEE',
    name: 'Employee',
    description: 'Individual contributors receiving contextual notifications, completing assigned tasks, and submitting acknowledgements.',
    isSystem: true,
    accessLevel: 'Standard',
    status: 'active',
    permissions: [
      'decisions:view',
      'notif:view',
      'tasks:view',
      'org:view_employees', 'org:view_teams',
    ],
  },
  {
    id: 'ROLE-AUDITOR',
    name: 'Auditor',
    description: 'Compliance and regulatory inspection officer with read-only access to decisions, immutable audit traces, and reversal logs.',
    isSystem: true,
    accessLevel: 'Auditor',
    status: 'active',
    permissions: [
      'decisions:view',
      'impact:view', 'impact:direct', 'impact:indirect',
      'org:view_employees', 'org:view_teams',
      'admin:audit',
    ],
  },
  {
    id: 'ROLE-SECURITY-LEAD',
    name: 'Security & Compliance Lead',
    description: 'Custom security coordinator enforcing data processing addenda, confidentiality policies, and zero-leakage boundaries.',
    isSystem: false,
    accessLevel: 'Custom',
    status: 'active',
    permissions: [
      'decisions:view',
      'impact:view', 'impact:direct', 'impact:indirect', 'impact:employee_details',
      'notif:view', 'tasks:view', 'tasks:manage',
      'org:view_employees', 'org:view_teams',
      'admin:permissions', 'admin:audit',
    ],
  },
]

export type ConfidentialityLevel = 'Public' | 'Internal' | 'Confidential' | 'Highly Confidential'

export interface ConfidentialityTier {
  level: ConfidentialityLevel
  badgeColor: string
  description: string
  visibilityScope: string
  authorizedRoles: string[]
  leakageRisk: 'Zero' | 'Low' | 'High' | 'Critical'
}

export const CONFIDENTIALITY_TIERS: ConfidentialityTier[] = [
  {
    level: 'Public',
    badgeColor: 'bg-ws-100 text-ws-700 border-ws-200',
    description: 'Non-sensitive business announcements, public roadmap changes, and open vendor disclosures.',
    visibilityScope: 'Visible to all employees, contractors, and external ecosystem partners.',
    authorizedRoles: ['Administrator', 'Executive', 'Decision Owner', 'Team Lead', 'Employee', 'Auditor'],
    leakageRisk: 'Zero',
  },
  {
    level: 'Internal',
    badgeColor: 'bg-blue-50 text-blue-700 border-blue-200',
    description: 'Standard operational business decisions, internal product roadmaps, and non-sensitive schedule adjustments.',
    visibilityScope: 'All verified full-time employees across the organization.',
    authorizedRoles: ['Administrator', 'Executive', 'Decision Owner', 'Team Lead', 'Employee', 'Auditor'],
    leakageRisk: 'Low',
  },
  {
    level: 'Confidential',
    badgeColor: 'bg-amber-50 text-amber-700 border-amber-200',
    description: 'Departmental reorganizations, vendor contractual modifications, and non-public client strategic initiatives.',
    visibilityScope: 'Restricted to affected department leadership, named task assignees, and executive sponsors.',
    authorizedRoles: ['Administrator', 'Executive', 'Decision Owner', 'Security & Compliance Lead'],
    leakageRisk: 'High',
  },
  {
    level: 'Highly Confidential',
    badgeColor: 'bg-red-50 text-red-700 border-red-200',
    description: 'C-Suite capital allocations, major M&A transactions, executive restructuring, and severe disciplinary inquiries.',
    visibilityScope: 'Strictly sealed to C-Suite executive signatories, named approvers, and corporate legal counsel.',
    authorizedRoles: ['Administrator', 'Executive'],
    leakageRisk: 'Critical',
  },
]

export interface AccessPolicyRecord {
  id: string
  name: string
  description: string
  confidentialityLevel: ConfidentialityLevel
  applicableRoles: string[]
  resourceType: 'Decisions' | 'Impact Graph' | 'Work Items' | 'Financial Metrics' | 'Audit Logs'
  status: 'active' | 'inactive'
  lastUpdated: string
}

export const INITIAL_POLICIES: AccessPolicyRecord[] = [
  {
    id: 'POL-001',
    name: 'Executive Restructuring Redaction',
    description: 'Redacts employee names and compensation impacts for decisions classified as Highly Confidential.',
    confidentialityLevel: 'Highly Confidential',
    applicableRoles: ['Administrator', 'Executive'],
    resourceType: 'Decisions',
    status: 'active',
    lastUpdated: '2026-01-15',
  },
  {
    id: 'POL-002',
    name: 'Zero-Leakage Multi-Hop Graph Policy',
    description: 'Masks indirect pass-through closed work item titles for viewers below Confidential clearance.',
    confidentialityLevel: 'Confidential',
    applicableRoles: ['Administrator', 'Executive', 'Decision Owner'],
    resourceType: 'Impact Graph',
    status: 'active',
    lastUpdated: '2026-01-18',
  },
  {
    id: 'POL-003',
    name: 'Cloud Infrastructure Vendor Disclosures',
    description: 'Restricts cloud vendor pricing addenda and DPA negotiations to Security and Legal personnel.',
    confidentialityLevel: 'Confidential',
    applicableRoles: ['Administrator', 'Executive', 'Security & Compliance Lead'],
    resourceType: 'Work Items',
    status: 'active',
    lastUpdated: '2026-01-20',
  },
  {
    id: 'POL-004',
    name: 'Standard Operational Notifications',
    description: 'Allows broadcast delivery of approved milestone adjustments across all affected team rosters.',
    confidentialityLevel: 'Internal',
    applicableRoles: ['Administrator', 'Executive', 'Decision Owner', 'Team Lead', 'Employee'],
    resourceType: 'Decisions',
    status: 'active',
    lastUpdated: '2026-01-22',
  },
  {
    id: 'POL-005',
    name: 'Auditor Event Ledger Inspection',
    description: 'Grants read-only cryptographic proof verification of decision reversal histories.',
    confidentialityLevel: 'Highly Confidential',
    applicableRoles: ['Administrator', 'Auditor'],
    resourceType: 'Audit Logs',
    status: 'inactive',
    lastUpdated: '2026-01-10',
  },
]

export interface UserAccessRecord {
  employeeId: string
  name: string
  email: string
  team: string
  department: string
  roleId: string
  roleName: string
  clearance: 'Public' | 'Internal' | 'Confidential' | 'Restricted'
  accountStatus: 'active' | 'suspended' | 'pending_review'
  lastActivity: string
}

export const INITIAL_USER_ACCESS: UserAccessRecord[] = [
  { employeeId: 'E000', name: 'Sarah Mitchell', email: 'sarah.mitchell@ripple.enterprise', team: 'Executive Committee', department: 'Executive Management', roleId: 'ROLE-EXEC', roleName: 'Executive', clearance: 'Restricted', accountStatus: 'active', lastActivity: '5 mins ago' },
  { employeeId: 'E010', name: 'Priya Kapoor', email: 'priya.kapoor@ripple.enterprise', team: 'Cloud & Infrastructure', department: 'Engineering', roleId: 'ROLE-EXEC', roleName: 'Executive', clearance: 'Restricted', accountStatus: 'active', lastActivity: '12 mins ago' },
  { employeeId: 'E020', name: 'Marcus Webb', email: 'marcus.webb@ripple.enterprise', team: 'Financial Planning & Accounting', department: 'Finance & Legal', roleId: 'ROLE-EXEC', roleName: 'Executive', clearance: 'Restricted', accountStatus: 'active', lastActivity: '1 hour ago' },
  { employeeId: 'E030', name: 'Alexandra Chen', email: 'alexandra.chen@ripple.enterprise', team: 'People Operations & Culture', department: 'People & HR', roleId: 'ROLE-EXEC', roleName: 'Executive', clearance: 'Confidential', accountStatus: 'active', lastActivity: '30 mins ago' },
  { employeeId: 'E040', name: 'David Park', email: 'david.park@ripple.enterprise', team: 'Enterprise Sales', department: 'Revenue & Sales', roleId: 'ROLE-DEC-OWNER', roleName: 'Decision Owner', clearance: 'Confidential', accountStatus: 'active', lastActivity: '2 hours ago' },
  { employeeId: 'E050', name: 'Nina Reeves', email: 'nina.reeves@ripple.enterprise', team: 'Customer Success & Support', department: 'Customer Operations', roleId: 'ROLE-DEC-OWNER', roleName: 'Decision Owner', clearance: 'Confidential', accountStatus: 'active', lastActivity: '3 hours ago' },
  { employeeId: 'E060', name: 'Sandra Voss', email: 'sandra.voss@ripple.enterprise', team: 'Executive Committee', department: 'Executive Management', roleId: 'ROLE-AUDITOR', roleName: 'Auditor', clearance: 'Restricted', accountStatus: 'active', lastActivity: '10 mins ago' },
  { employeeId: 'E070', name: 'Leo Martins', email: 'leo.martins@ripple.enterprise', team: 'Product Design & UX', department: 'Product & Design', roleId: 'ROLE-TEAM-LEAD', roleName: 'Team Lead', clearance: 'Internal', accountStatus: 'active', lastActivity: '45 mins ago' },
  { employeeId: 'E080', name: 'Karan Singh', email: 'karan.singh@ripple.enterprise', team: 'Information Security & Compliance', department: 'Security & Compliance', roleId: 'ROLE-ADMIN', roleName: 'Administrator', clearance: 'Restricted', accountStatus: 'active', lastActivity: 'Just now' },
  { employeeId: 'E090', name: 'Ananya Iyer', email: 'ananya.iyer@ripple.enterprise', team: 'Growth & Product Marketing', department: 'Marketing', roleId: 'ROLE-DEC-OWNER', roleName: 'Decision Owner', clearance: 'Confidential', accountStatus: 'active', lastActivity: '4 hours ago' },
  { employeeId: 'E011', name: 'Arjun Mehta', email: 'arjun.mehta@ripple.enterprise', team: 'Cloud & Infrastructure', department: 'Engineering', roleId: 'ROLE-TEAM-LEAD', roleName: 'Team Lead', clearance: 'Internal', accountStatus: 'active', lastActivity: '20 mins ago' },
  { employeeId: 'E012', name: 'Elena Rostova', email: 'elena.rostova@ripple.enterprise', team: 'Core Platform Engineering', department: 'Engineering', roleId: 'ROLE-TEAM-LEAD', roleName: 'Team Lead', clearance: 'Confidential', accountStatus: 'active', lastActivity: '1 hour ago' },
  { employeeId: 'E013', name: 'Rohan Gupta', email: 'rohan.gupta@ripple.enterprise', team: 'Core Platform Engineering', department: 'Engineering', roleId: 'ROLE-EMPLOYEE', roleName: 'Employee', clearance: 'Internal', accountStatus: 'active', lastActivity: '35 mins ago' },
  { employeeId: 'E014', name: 'Aiden Cross', email: 'aiden.cross@ripple.enterprise', team: 'Cloud & Infrastructure', department: 'Engineering', roleId: 'ROLE-EMPLOYEE', roleName: 'Employee', clearance: 'Internal', accountStatus: 'active', lastActivity: '2 days ago' },
  { employeeId: 'E081', name: 'Sneha Patel', email: 'sneha.patel@ripple.enterprise', team: 'Information Security & Compliance', department: 'Security & Compliance', roleId: 'ROLE-SECURITY-LEAD', roleName: 'Security & Compliance Lead', clearance: 'Confidential', accountStatus: 'active', lastActivity: '15 mins ago' },
  { employeeId: 'E082', name: 'Vikram Nair', email: 'vikram.nair@ripple.enterprise', team: 'Information Security & Compliance', department: 'Security & Compliance', roleId: 'ROLE-SECURITY-LEAD', roleName: 'Security & Compliance Lead', clearance: 'Confidential', accountStatus: 'active', lastActivity: '50 mins ago' },
  { employeeId: 'E031', name: 'Maya Krishnan', email: 'maya.krishnan@ripple.enterprise', team: 'People Operations & Culture', department: 'People & HR', roleId: 'ROLE-EMPLOYEE', roleName: 'Employee', clearance: 'Internal', accountStatus: 'active', lastActivity: '3 hours ago' },
  { employeeId: 'E041', name: 'Dev Kapoor', email: 'dev.kapoor@ripple.enterprise', team: 'Enterprise Sales', department: 'Revenue & Sales', roleId: 'ROLE-EMPLOYEE', roleName: 'Employee', clearance: 'Internal', accountStatus: 'active', lastActivity: '6 hours ago' },
  { employeeId: 'E001', name: 'Tanya Verma', email: 'tanya.verma@ripple.enterprise', team: 'Product Design & UX', department: 'Product & Design', roleId: 'ROLE-DEC-OWNER', roleName: 'Decision Owner', clearance: 'Internal', accountStatus: 'active', lastActivity: '25 mins ago' },
  { employeeId: 'E021', name: 'Kavita Reddy', email: 'kavita.reddy@ripple.enterprise', team: 'Financial Planning & Accounting', department: 'Finance & Legal', roleId: 'ROLE-TEAM-LEAD', roleName: 'Team Lead', clearance: 'Confidential', accountStatus: 'active', lastActivity: '1 day ago' },
  { employeeId: 'E099', name: 'Zack Foster', email: 'zack.foster@ripple.enterprise', team: 'Unassigned', department: 'Engineering', roleId: 'ROLE-EMPLOYEE', roleName: 'Employee', clearance: 'Internal', accountStatus: 'pending_review', lastActivity: 'Pending review' },
]

// ── Preview Demonstration Scenarios ──
export interface PreviewScenarioDecision {
  id: string
  title: string
  category: string
  owner: string
  ownerRole: string
  effectiveDate: string
  confidentiality: ConfidentialityLevel
  businessJustification: string
  budgetImpact: string
  affectedTeams: string[]
  directWorkItems: string[]
  indirectConsequences: string[]
}

export const PREVIEW_DECISIONS: PreviewScenarioDecision[] = [
  {
    id: 'DEC-2026-014',
    title: 'Q1 Cloud Infrastructure Overhaul & Distributed DB Cutover',
    category: 'Infrastructure',
    owner: 'Priya Kapoor',
    ownerRole: 'CTO',
    effectiveDate: '2026-02-01',
    confidentiality: 'Confidential',
    businessJustification: 'Transition legacy on-premise relational databases to managed cloud architecture to mitigate $1.4M annual outage liability.',
    budgetImpact: '$420,000 CapEx reallocation from on-prem license renewals to cloud providers.',
    affectedTeams: ['Cloud & Infrastructure', 'Core Platform Engineering', 'Customer Operations', 'Security & Compliance'],
    directWorkItems: ['W080 Database Blue-Green Migration', 'W081 Cloud VPC Provisioning'],
    indirectConsequences: ['Customer downtime advisory notices', 'GDPR EU Data Processing Addendum update'],
  },
  {
    id: 'DEC-2026-012',
    title: 'Regional Sales Team Restructuring & Territory Realignment',
    category: 'People & HR',
    owner: 'Alexandra Chen',
    ownerRole: 'VP People',
    effectiveDate: '2026-02-15',
    confidentiality: 'Highly Confidential',
    businessJustification: 'Consolidate redundant regional accounts, reassess 42 sales quotas, and eliminate tier-2 territory overlaps.',
    budgetImpact: 'Headcount compensation adjustments totaling $380,000 and severance reserve allocation.',
    affectedTeams: ['Enterprise Sales', 'People Operations & Culture'],
    directWorkItems: ['W010 Sales Team Restructuring Plan', 'W030 Territory Realignment Model'],
    indirectConsequences: ['Employee re-reporting notifications', 'CRM account migration conflict handling'],
  },
  {
    id: 'DEC-2026-011',
    title: 'Security Hardening & Automated Vulnerability Scanning Mandate',
    category: 'Security & Compliance',
    owner: 'Karan Singh',
    ownerRole: 'CISO',
    effectiveDate: '2026-01-20',
    confidentiality: 'Internal',
    businessJustification: 'Mandate SAST/DAST gating across all CI/CD deployment pipelines to maintain SOC2 Type II compliance.',
    budgetImpact: '$65,000 annual tooling licenses and developer training.',
    affectedTeams: ['Information Security & Compliance', 'Core Platform Engineering'],
    directWorkItems: ['W090 SAST/DAST Pipeline Integration', 'W074 Auth & Gateway Middleware'],
    indirectConsequences: ['Mandatory employee policy acknowledgement form'],
  },
]
