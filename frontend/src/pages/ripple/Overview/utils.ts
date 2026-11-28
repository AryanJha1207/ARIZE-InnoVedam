import { demoRecentDecisions } from './data'

/** Generate and trigger download of a CSV report */
export function exportDashboardCSV(): void {
  const headers = ['Decision ID', 'Title', 'Owner', 'Date', 'Status', 'Priority', 'Affected Teams', 'Stakeholders']
  const rows = demoRecentDecisions.map(d => [
    d.id,
    `"${d.title}"`,
    d.owner,
    d.date,
    d.status,
    d.priority,
    `"${d.affectedTeams.join(', ')}"`,
    d.stakeholderCount,
  ])
  const csv = [headers, ...rows].map(r => r.join(',')).join('\n')
  const blob = new Blob([csv], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'ripple_dashboard_report.csv'
  a.click()
  URL.revokeObjectURL(url)
}

/** Format relative time */
export function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1)  return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24)  return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  if (days < 7)  return `${days}d ago`
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

/** Format date string */
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}
