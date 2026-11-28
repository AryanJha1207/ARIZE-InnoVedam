/* ────────────────────────────────────────────────────────
   RIPPLE  –  Demo Data (Phase 1 frontend development)
   This file contains realistic demonstration data only.
   It is completely separate from the official challenge dataset.
   ──────────────────────────────────────────────────────── */

export interface DemoUser {
  id: string
  name: string
  email: string
  role: string
  department: string
  avatar?: string
  initials: string
}

export interface DemoNotification {
  id: string
  type: 'decision_approved' | 'impact_alert' | 'task_assigned' | 'reversal_required' | 'review_needed'
  title: string
  message: string
  time: string
  read: boolean
  priority: 'high' | 'medium' | 'low'
  decisionId?: string
}

export interface DemoSearchResult {
  id: string
  type: 'decision' | 'employee' | 'program' | 'task'
  title: string
  subtitle: string
  href: string
}

// Current logged-in user (demo)
export const demoCurrentUser: DemoUser = {
  id: 'U001',
  name: 'Alexandra Chen',
  email: 'a.chen@acme-corp.com',
  role: 'Head of Operations',
  department: 'Operations',
  initials: 'AC',
}

// All demo team members
export const demoTeamMembers: DemoUser[] = [
  { id: 'U002', name: 'Marcus Webb',    email: 'm.webb@acme-corp.com',    role: 'Engineering Manager',    department: 'Engineering',      initials: 'MW' },
  { id: 'U003', name: 'Priya Sharma',   email: 'p.sharma@acme-corp.com',  role: 'Product Manager',        department: 'Product',          initials: 'PS' },
  { id: 'U004', name: 'James Okoye',    email: 'j.okoye@acme-corp.com',   role: 'Finance Lead',           department: 'Finance',          initials: 'JO' },
  { id: 'U005', name: 'Sofia Laurent',  email: 's.laurent@acme-corp.com', role: 'Legal Counsel',          department: 'Legal',            initials: 'SL' },
  { id: 'U006', name: 'David Kim',      email: 'd.kim@acme-corp.com',     role: 'VP Sales',               department: 'Sales',            initials: 'DK' },
  { id: 'U007', name: 'Rachel Torres',  email: 'r.torres@acme-corp.com',  role: 'HR Director',            department: 'HR',               initials: 'RT' },
  { id: 'U008', name: 'Leo Osei',       email: 'l.osei@acme-corp.com',    role: 'Platform Engineer',      department: 'Engineering',      initials: 'LO' },
  { id: 'U009', name: 'Yuki Tanaka',    email: 'y.tanaka@acme-corp.com',  role: 'UX Lead',                department: 'Design',           initials: 'YT' },
  { id: 'U010', name: 'Amara Nwosu',    email: 'a.nwosu@acme-corp.com',   role: 'Data Analyst',           department: 'Analytics',        initials: 'AN' },
]

// Unread notifications with realistic content aligned with RIPPLE demo records
export const demoNotifications: DemoNotification[] = [
  {
    id: 'N001',
    type: 'decision_approved',
    title: 'Decision approved: DEC-2026-014',
    message: 'Cloud Migration Strategy Q1 2026 has been approved. 4 teams and 14 work items are affected.',
    time: '2 minutes ago',
    read: false,
    priority: 'high',
    decisionId: 'DEC-2026-014',
  },
  {
    id: 'N002',
    type: 'impact_alert',
    title: 'High-impact ripple detected',
    message: 'Budget Reallocation 2026 (DEC-2026-012) is impacting downstream deliverables across Sales & HR.',
    time: '18 minutes ago',
    read: false,
    priority: 'high',
    decisionId: 'DEC-2026-012',
  },
  {
    id: 'N003',
    type: 'task_assigned',
    title: 'Action required: TSK-2026-001',
    message: 'Migrate production databases to cloud infrastructure is awaiting progress updates.',
    time: '1 hour ago',
    read: false,
    priority: 'medium',
    decisionId: 'DEC-2026-014',
  },
  {
    id: 'N004',
    type: 'review_needed',
    title: 'Review requested: DEC-2026-011',
    message: 'Go-to-Market Pivot — APAC Region has pending stakeholder acknowledgements.',
    time: '3 hours ago',
    read: true,
    priority: 'medium',
    decisionId: 'DEC-2026-011',
  },
  {
    id: 'N005',
    type: 'reversal_required',
    title: 'Reversal impact notice: DEC-2026-009',
    message: 'Vendor Contract Termination — Infra has been reversed. Please review associated tasks.',
    time: 'Yesterday, 4:12 PM',
    read: true,
    priority: 'low',
    decisionId: 'DEC-2026-009',
  },
]

export const demoUnreadCount = demoNotifications.filter((n) => !n.read).length

// Quick search results aligned with actual RIPPLE routes & IDs
export const demoSearchResults: DemoSearchResult[] = [
  { id: 'S1', type: 'decision', title: 'DEC-2026-014 · Cloud Migration Strategy Q1 2026', subtitle: 'Approved · 4 teams affected', href: '/decisions?decision=DEC-2026-014' },
  { id: 'S2', type: 'decision', title: 'DEC-2026-012 · Budget Reallocation 2026', subtitle: 'Approved · High Impact', href: '/decisions?decision=DEC-2026-012' },
  { id: 'S3', type: 'decision', title: 'DEC-2026-009 · Vendor Contract Termination — Infra', subtitle: 'Reversed · Historical Record', href: '/decisions?decision=DEC-2026-009' },
  { id: 'S4', type: 'employee', title: 'Marcus Webb', subtitle: 'CFO · Financial Planning', href: '/employees' },
  { id: 'S5', type: 'employee', title: 'Priya Kapoor', subtitle: 'CTO · Cloud & Infrastructure', href: '/employees' },
  { id: 'S6', type: 'program',  title: 'Cloud Migration Impact Graph', subtitle: 'DEC-2026-014 · 14 nodes', href: '/impact-explorer?decision=DEC-2026-014' },
  { id: 'S7', type: 'program',  title: 'Budget Reallocation Impact Graph', subtitle: 'DEC-2026-012 · 3 teams', href: '/impact-explorer?decision=DEC-2026-012' },
  { id: 'S8', type: 'task',     title: 'TSK-2026-001 · Migrate production databases', subtitle: 'In Progress · Critical', href: '/my-tasks?task=TSK-2026-001' },
]
