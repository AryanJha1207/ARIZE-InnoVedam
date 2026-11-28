/**
 * RIPPLE Employees & Teams — Utility Functions
 */

import type { EmployeeRecord, TeamRecord } from './data'

export function generateNextEmployeeId(employees: EmployeeRecord[]): string {
  const nums = employees
    .map((e) => {
      const match = e.id.match(/\d+/)
      return match ? parseInt(match[0], 10) : 0
    })
    .filter((n) => !isNaN(n))
  const max = Math.max(...nums, 0)
  return `E${String(max + 1).padStart(3, '0')}`
}

export function generateNextTeamId(teams: TeamRecord[], dept: string): string {
  const prefix = dept
    .split(/\s+/)
    .map((w) => w[0].toUpperCase())
    .join('')
    .slice(0, 3)
  const count = teams.filter((t) => t.id.startsWith(`TM-${prefix}`)).length
  return `TM-${prefix}-${String(count + 1).padStart(2, '0')}`
}

export function exportEmployeesCSV(employees: EmployeeRecord[]): void {
  const headers = [
    'Employee ID',
    'Full Name',
    'Email',
    'Job Title',
    'Department',
    'Team',
    'Role',
    'Status',
    'Clearance',
    'Manager',
    'Location',
    'Hire Date',
  ]
  const rows = employees.map((e) => [
    e.id,
    `"${e.name}"`,
    e.email,
    `"${e.jobTitle}"`,
    `"${e.department}"`,
    `"${e.team}"`,
    e.role,
    e.status,
    e.clearance,
    `"${e.managerName || 'None'}"`,
    `"${e.location}"`,
    e.hireDate,
  ])

  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
  downloadBlob(csv, `ripple-employees-${new Date().toISOString().slice(0, 10)}.csv`)
}

export function exportTeamsCSV(teams: TeamRecord[]): void {
  const headers = [
    'Team ID',
    'Team Name',
    'Department',
    'Team Leader',
    'Leader Role',
    'Member Count',
    'Status',
    'Active Decisions',
    'Affected Work Items',
  ]
  const rows = teams.map((t) => [
    t.id,
    `"${t.name}"`,
    `"${t.department}"`,
    `"${t.leaderName}"`,
    `"${t.leaderRole}"`,
    t.memberCount,
    t.status,
    t.impactSummary.activeDecisions,
    t.impactSummary.affectedWorkItems,
  ])

  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
  downloadBlob(csv, `ripple-teams-${new Date().toISOString().slice(0, 10)}.csv`)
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

export const STATUS_CONFIG: Record<
  EmployeeRecord['status'],
  { label: string; badgeClass: string; dotClass: string }
> = {
  active:     { label: 'Active',     badgeClass: 'bg-green-50 text-green-700 border-green-200', dotClass: 'bg-green-500' },
  on_leave:   { label: 'On Leave',   badgeClass: 'bg-amber-50 text-amber-700 border-amber-200', dotClass: 'bg-amber-500' },
  pending:    { label: 'Pending',    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',   dotClass: 'bg-blue-500' },
  offboarded: { label: 'Offboarded', badgeClass: 'bg-ws-100 text-ws-600 border-ws-200',       dotClass: 'bg-ws-400' },
}

export const ROLE_CONFIG: Record<
  EmployeeRecord['role'],
  { label: string; badgeClass: string }
> = {
  Executive:  { label: 'Executive',  badgeClass: 'bg-purple-50 text-purple-700 border-purple-200' },
  Manager:    { label: 'Manager',    badgeClass: 'bg-brand-50 text-brand-700 border-brand-200' },
  Lead:       { label: 'Lead',       badgeClass: 'bg-blue-50 text-blue-700 border-blue-200' },
  Specialist: { label: 'Specialist', badgeClass: 'bg-teal-50 text-teal-700 border-teal-200' },
  Associate:  { label: 'Associate',  badgeClass: 'bg-ws-100 text-ws-700 border-ws-200' },
}

export const CLEARANCE_CONFIG: Record<
  EmployeeRecord['clearance'],
  { label: string; badgeClass: string }
> = {
  Public:       { label: 'Public',       badgeClass: 'bg-ws-100 text-ws-700' },
  Internal:     { label: 'Internal',     badgeClass: 'bg-blue-50 text-blue-700' },
  Confidential: { label: 'Confidential', badgeClass: 'bg-amber-50 text-amber-700' },
  Restricted:   { label: 'Restricted',   badgeClass: 'bg-red-50 text-red-700' },
}

export const TEAM_STATUS_CONFIG: Record<
  TeamRecord['status'],
  { label: string; badgeClass: string }
> = {
  active:       { label: 'Active',       badgeClass: 'bg-green-50 text-green-700 border-green-200' },
  reorganizing: { label: 'Reorganizing', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200' },
  draft:        { label: 'Draft',        badgeClass: 'bg-ws-100 text-ws-600 border-ws-200' },
}
