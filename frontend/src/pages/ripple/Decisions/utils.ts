import type { DecisionRecord, DecisionStatus } from './data'

export function formatDate(iso: string): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function formatDateTime(iso: string): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function generateNextDecisionId(decisions: DecisionRecord[]): string {
  let maxNum = 14
  for (const d of decisions) {
    const match = d.id.match(/DEC-2026-(\d+)/)
    if (match) {
      const n = parseInt(match[1], 10)
      if (n > maxNum) maxNum = n
    }
  }
  return `DEC-2026-${String(maxNum + 1).padStart(3, '0')}`
}

export function canEditDraft(status: DecisionStatus): boolean {
  return status === 'draft'
}

export function canSubmitForApproval(status: DecisionStatus): boolean {
  return status === 'draft'
}

export function canApproveOrReject(status: DecisionStatus): boolean {
  return status === 'pending_approval'
}

export function canReverseDecision(status: DecisionStatus): boolean {
  return status === 'approved'
}

export function exportDecisionsCSV(decisions: DecisionRecord[]): void {
  const headers = [
    'Decision ID',
    'Title',
    'Category',
    'Owner',
    'Created Date',
    'Effective Date',
    'Priority',
    'Status',
    'Confidentiality',
    'Affected Teams',
    'Stakeholders',
  ]
  const rows = decisions.map((d) => [
    d.id,
    `"${d.title.replace(/"/g, '""')}"`,
    `"${d.category}"`,
    `"${d.owner}"`,
    d.createdDate,
    d.effectiveDate,
    d.priority,
    d.status,
    d.confidentiality,
    `"${d.affectedTeams.join(', ')}"`,
    d.stakeholderCount,
  ])
  const csv = [headers, ...rows].map((r) => r.join(',')).join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'ripple_decisions_export.csv'
  a.click()
  URL.revokeObjectURL(url)
}
