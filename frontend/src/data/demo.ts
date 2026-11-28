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

// Unread notifications with realistic content
export const demoNotifications: DemoNotification[] = [
  {
    id: 'N001',
    type: 'decision_approved',
    title: 'Decision approved',
    message: 'Q4 budget reallocation for Project Phoenix has been approved. 7 teams are affected.',
    time: '2 minutes ago',
    read: false,
    priority: 'high',
    decisionId: 'D-2024-089',
  },
  {
    id: 'N002',
    type: 'impact_alert',
    title: 'High-impact ripple detected',
    message: 'Vendor contract renegotiation is impacting 12 downstream milestones across 4 programs.',
    time: '18 minutes ago',
    read: false,
    priority: 'high',
    decisionId: 'D-2024-087',
  },
  {
    id: 'N003',
    type: 'task_assigned',
    title: 'Action required',
    message: 'You have been assigned to acknowledge the workforce restructuring notice.',
    time: '1 hour ago',
    read: false,
    priority: 'medium',
  },
  {
    id: 'N004',
    type: 'review_needed',
    title: 'Review requested',
    message: 'Marcus Webb has requested your approval on the Platform Architecture decision.',
    time: '3 hours ago',
    read: true,
    priority: 'medium',
    decisionId: 'D-2024-085',
  },
  {
    id: 'N005',
    type: 'reversal_required',
    title: 'Reversal impact notice',
    message: 'Decision D-2024-079 has been reversed. Please review associated tasks.',
    time: 'Yesterday, 4:12 PM',
    read: true,
    priority: 'low',
    decisionId: 'D-2024-079',
  },
]

export const demoUnreadCount = demoNotifications.filter((n) => !n.read).length

// Quick search results
export const demoSearchResults: DemoSearchResult[] = [
  { id: 'S1', type: 'decision', title: 'Q4 Budget Reallocation',         subtitle: 'Approved · 7 teams affected',     href: '/decisions' },
  { id: 'S2', type: 'decision', title: 'Vendor Contract Renegotiation',  subtitle: 'Under Review · High Impact',       href: '/decisions' },
  { id: 'S3', type: 'decision', title: 'Platform Architecture Overhaul', subtitle: 'Pending Approval',                 href: '/decisions' },
  { id: 'S4', type: 'employee', title: 'Marcus Webb',                    subtitle: 'Engineering Manager',              href: '/employees' },
  { id: 'S5', type: 'employee', title: 'Priya Sharma',                   subtitle: 'Product Manager',                  href: '/employees' },
  { id: 'S6', type: 'program',  title: 'Project Phoenix',                subtitle: '8 decisions · 23 work items',      href: '/impact-explorer' },
  { id: 'S7', type: 'program',  title: 'Platform Modernization',         subtitle: '4 decisions · 15 work items',      href: '/impact-explorer' },
  { id: 'S8', type: 'task',     title: 'Acknowledge restructuring notice', subtitle: 'Assigned to you · Overdue',      href: '/my-tasks' },
]
