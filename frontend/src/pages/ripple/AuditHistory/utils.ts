/**
 * RIPPLE Audit History & Activity Tracking — Utilities
 */

import type { AuditEventRecord, AuditCategory, AuditSeverity } from './data'

export function exportAuditCSV(events: AuditEventRecord[]): void {
  const headers = [
    'Event ID',
    'Timestamp',
    'Category',
    'Event Type',
    'Actor Name',
    'Actor Role',
    'Related Entity Type',
    'Related Entity ID',
    'Related Entity Name',
    'Description',
    'Action',
    'Severity',
    'Outcome',
    'IP Address (Demo)',
  ]

  const rows = events.map((e) => [
    e.id,
    e.timestamp,
    e.category,
    e.eventType,
    `"${e.actor}"`,
    `"${e.actorRole}"`,
    e.relatedEntity.type,
    e.relatedEntity.id,
    `"${e.relatedEntity.name}"`,
    `"${e.shortDescription}"`,
    `"${e.action}"`,
    e.severity,
    e.outcome,
    `"${e.ipAddress}"`,
  ])

  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
  downloadBlob(csv, `ripple-audit-log-${new Date().toISOString().slice(0, 10)}.csv`)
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

export function formatTimestamp(iso: string): string {
  try {
    const d = new Date(iso)
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
  } catch {
    return iso
  }
}

export const CATEGORY_STYLES: Record<
  AuditCategory,
  { label: string; badgeClass: string; borderClass: string }
> = {
  Decisions:          { label: 'Decisions',          badgeClass: 'bg-brand-50 text-brand-700 border-brand-200',    borderClass: 'border-l-brand-600' },
  'Impact Analysis':  { label: 'Impact Analysis',   badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',  borderClass: 'border-l-purple-600' },
  Notifications:      { label: 'Notifications',      badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',        borderClass: 'border-l-blue-600' },
  Tasks:              { label: 'Tasks',              badgeClass: 'bg-teal-50 text-teal-700 border-teal-200',        borderClass: 'border-l-teal-600' },
  'Employees & Teams':{ label: 'Employees & Teams',  badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',  borderClass: 'border-l-indigo-600' },
  'Access Control':   { label: 'Access Control',     badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',    borderClass: 'border-l-amber-600' },
  Confidentiality:    { label: 'Confidentiality',    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',        borderClass: 'border-l-rose-600' },
  'System Activity':  { label: 'System Activity',    badgeClass: 'bg-ws-100 text-ws-700 border-ws-200',            borderClass: 'border-l-ws-500' },
}

export const SEVERITY_CONFIG: Record<
  AuditSeverity,
  { label: string; badgeClass: string; dotClass: string }
> = {
  critical: { label: 'Critical', badgeClass: 'bg-red-50 text-red-700 border-red-200',       dotClass: 'bg-red-500' },
  high:     { label: 'High',     badgeClass: 'bg-amber-50 text-amber-800 border-amber-200', dotClass: 'bg-amber-500' },
  medium:   { label: 'Medium',   badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',    dotClass: 'bg-blue-500' },
  low:      { label: 'Low',      badgeClass: 'bg-ws-100 text-ws-600 border-ws-200',         dotClass: 'bg-ws-400' },
}

export const OUTCOME_CONFIG = {
  success: { label: 'Success', badgeClass: 'bg-green-50 text-green-700 border-green-200' },
  failure: { label: 'Blocked / Denied', badgeClass: 'bg-red-50 text-red-700 border-red-200' },
  warning: { label: 'Reversal Warning', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
}
