import React from 'react'
import { AlertTriangle, ArrowUpDown } from 'lucide-react'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { cn } from '@/lib/cn'
import type { OrgImpactRow, Severity } from '../data'

const severityConfig: Record<Severity, { label: string; variant: 'danger' | 'warning' | 'info' | 'default'; bar: string }> = {
  critical: { label: 'Critical', variant: 'danger',  bar: 'bg-danger-500' },
  high:     { label: 'High',     variant: 'warning', bar: 'bg-warning-500' },
  medium:   { label: 'Medium',   variant: 'info',    bar: 'bg-brand-400' },
  low:      { label: 'Low',      variant: 'default', bar: 'bg-ws-300' },
}

type SortKey = 'affectedEmployees' | 'impactedItems' | 'criticalCount'

interface OrgImpactTableProps { data: OrgImpactRow[] }

export const OrgImpactTable: React.FC<OrgImpactTableProps> = ({ data }) => {
  const [sortKey, setSortKey] = React.useState<SortKey>('affectedEmployees')
  const [sortAsc, setSortAsc] = React.useState(false)

  const sorted = [...data].sort((a, b) =>
    sortAsc ? a[sortKey] - b[sortKey] : b[sortKey] - a[sortKey]
  )

  const handleSort = (key: SortKey) => {
    if (key === sortKey) setSortAsc(v => !v)
    else { setSortKey(key); setSortAsc(false) }
  }

  const maxEmployees = Math.max(...data.map(d => d.affectedEmployees))

  const SortBtn: React.FC<{ k: SortKey; label: string }> = ({ k, label }) => (
    <button
      onClick={() => handleSort(k)}
      className="flex items-center gap-1 text-xs font-semibold text-ws-500 hover:text-ws-800 transition-colors group"
    >
      {label}
      <ArrowUpDown size={11} className={cn('text-ws-300 group-hover:text-ws-500', sortKey === k && 'text-brand-500')} />
    </button>
  )

  return (
    <Card padding="none">
      <CardHeader className="px-5 pt-5 pb-0">
        <CardTitle>Organisational Impact Overview</CardTitle>
        <span className="text-xs text-ws-400">Teams by downstream impact severity</span>
      </CardHeader>

      <div className="overflow-x-auto mt-4">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-ws-100">
              <th className="text-left px-5 py-3 text-xs font-semibold text-ws-500">Team</th>
              <th className="text-left px-4 py-3"><SortBtn k="affectedEmployees" label="Affected" /></th>
              <th className="text-left px-4 py-3"><SortBtn k="impactedItems" label="Work Items" /></th>
              <th className="text-left px-4 py-3"><SortBtn k="criticalCount" label="Critical" /></th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-ws-500">Severity</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-ws-500">Impact Bar</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((row, i) => {
              const cfg = severityConfig[row.severity]
              return (
                <tr key={row.id} className={cn('border-b border-ws-50 hover:bg-ws-50 transition-colors', i === sorted.length - 1 && 'border-none')}>
                  <td className="px-5 py-3.5">
                    <div className="font-medium text-ws-900">{row.team}</div>
                    <div className="text-xs text-ws-400">{row.department}</div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-ws-800">{row.affectedEmployees}</span>
                      <span className="text-xs text-ws-400">employees</span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 font-semibold text-ws-700">{row.impactedItems}</td>
                  <td className="px-4 py-3.5">
                    {row.criticalCount > 0 ? (
                      <div className="flex items-center gap-1.5 text-danger-600 font-semibold">
                        <AlertTriangle size={13} />
                        {row.criticalCount}
                      </div>
                    ) : (
                      <span className="text-ws-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge variant={cfg.variant} size="sm">{cfg.label}</Badge>
                  </td>
                  <td className="px-4 py-3.5 min-w-[120px]">
                    <div className="h-1.5 bg-ws-100 rounded-full overflow-hidden">
                      <div
                        className={cn('h-full rounded-full transition-all duration-500', cfg.bar)}
                        style={{ width: `${(row.affectedEmployees / maxEmployees) * 100}%` }}
                      />
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Card>
  )
}
