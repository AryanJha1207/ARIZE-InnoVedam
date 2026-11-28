import React, { useState, useMemo } from 'react'
import { Search, ArrowUpDown, Eye, ChevronDown } from 'lucide-react'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import { Badge, type BadgeVariant } from '@/components/ui/Badge'
import { Avatar } from '@/components/ui/Avatar'
import { Drawer } from '@/components/ui/Drawer'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import type { RecentDecision, DecisionStatus, Priority } from '../data'
import { formatDate } from '../utils'

// ─── Config ──────────────────────────────────────────────────────────────────

const statusConfig: Record<DecisionStatus, { label: string; variant: BadgeVariant }> = {
  active:       { label: 'Active',        variant: 'brand' },
  under_review: { label: 'Under Review',  variant: 'violet' },
  draft:        { label: 'Draft',         variant: 'default' },
  completed:    { label: 'Completed',     variant: 'success' },
  reversed:     { label: 'Reversed',      variant: 'danger' },
}

const priorityConfig: Record<Priority, { label: string; variant: BadgeVariant }> = {
  critical: { label: 'Critical', variant: 'danger' },
  high:     { label: 'High',     variant: 'warning' },
  medium:   { label: 'Medium',   variant: 'info' },
  low:      { label: 'Low',      variant: 'default' },
}

const ALL_STATUSES = ['all', 'active', 'under_review', 'draft', 'completed', 'reversed'] as const
const statusLabels: Record<string, string> = {
  all: 'All', active: 'Active', under_review: 'Review', draft: 'Draft', completed: 'Completed', reversed: 'Reversed'
}

// ─── Detail Drawer ────────────────────────────────────────────────────────────

const DecisionDetail: React.FC<{ decision: RecentDecision; onClose: () => void }> = ({ decision, onClose }) => {
  const sc = statusConfig[decision.status]
  const pc = priorityConfig[decision.priority]
  return (
    <Drawer
      open={true}
      onClose={onClose}
      title={decision.title}
      subtitle={`${decision.id} · ${formatDate(decision.date)}`}
      width="max-w-lg"
      footer={
        <>
          <Button variant="secondary" size="md" onClick={onClose}>Close</Button>
          <Button variant="primary" size="md">Open Full Detail</Button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex gap-2 flex-wrap">
          <Badge variant={sc.variant} dot>{sc.label}</Badge>
          <Badge variant={pc.variant}>{pc.label} priority</Badge>
        </div>

        <div className="space-y-3">
          <div>
            <div className="text-xs font-semibold text-ws-400 uppercase tracking-wider mb-1">Decision Owner</div>
            <div className="flex items-center gap-2">
              <Avatar name={decision.owner} size="sm" />
              <div>
                <div className="text-sm font-medium text-ws-800">{decision.owner}</div>
                <div className="text-xs text-ws-400">{decision.ownerRole}</div>
              </div>
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold text-ws-400 uppercase tracking-wider mb-1">Affected Teams</div>
            <div className="flex flex-wrap gap-1.5">
              {decision.affectedTeams.map(t => (
                <span key={t} className="text-xs px-2 py-0.5 bg-ws-100 text-ws-600 rounded-full font-medium">{t}</span>
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold text-ws-400 uppercase tracking-wider mb-1">Stakeholders</div>
            <div className="text-sm font-semibold text-ws-800">{decision.stakeholderCount} people affected</div>
          </div>

          <div>
            <div className="text-xs font-semibold text-ws-400 uppercase tracking-wider mb-2">Decision Summary</div>
            <div className="bg-ws-50 rounded-lg p-3 text-sm text-ws-600 leading-relaxed">
              This is a demonstration record. In a live deployment, the full decision context, rationale, impact analysis, and downstream consequences would appear here.
            </div>
          </div>
        </div>
      </div>
    </Drawer>
  )
}

// ─── Main Table ───────────────────────────────────────────────────────────────

type SortKey = 'title' | 'date' | 'stakeholderCount'

interface RecentDecisionsProps { data: RecentDecision[] }

export const RecentDecisions: React.FC<RecentDecisionsProps> = ({ data }) => {
  const [search, setSearch]   = useState('')
  const [status, setStatus]   = useState<string>('all')
  const [sortKey, setSortKey] = useState<SortKey>('date')
  const [sortAsc, setSortAsc] = useState(false)
  const [selected, setSelected] = useState<RecentDecision | null>(null)
  const [filterOpen, setFilterOpen] = useState(false)
  const filterRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    if (!filterOpen) return
    const h = (e: MouseEvent) => { if (filterRef.current && !filterRef.current.contains(e.target as Node)) setFilterOpen(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [filterOpen])

  const rows = useMemo(() => {
    let r = data.filter(d => {
      const q = search.toLowerCase()
      const matchSearch = !q || d.title.toLowerCase().includes(q) || d.owner.toLowerCase().includes(q) || d.id.toLowerCase().includes(q)
      const matchStatus = status === 'all' || d.status === status
      return matchSearch && matchStatus
    })
    r = [...r].sort((a, b) => {
      if (sortKey === 'date') return sortAsc ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)
      if (sortKey === 'stakeholderCount') return sortAsc ? a.stakeholderCount - b.stakeholderCount : b.stakeholderCount - a.stakeholderCount
      return sortAsc ? a.title.localeCompare(b.title) : b.title.localeCompare(a.title)
    })
    return r
  }, [data, search, status, sortKey, sortAsc])

  const handleSort = (k: SortKey) => {
    if (k === sortKey) setSortAsc(v => !v)
    else { setSortKey(k); setSortAsc(false) }
  }

  const SortBtn: React.FC<{ k: SortKey; label: string }> = ({ k, label }) => (
    <button onClick={() => handleSort(k)} className="flex items-center gap-1 text-xs font-semibold text-ws-500 hover:text-ws-800 transition-colors">
      {label}
      <ArrowUpDown size={11} className={cn('text-ws-300', sortKey === k && 'text-brand-500')} />
    </button>
  )

  return (
    <>
      <Card padding="none">
        <CardHeader className="px-5 pt-5 pb-0">
          <CardTitle>Recent Decisions</CardTitle>
          <div className="flex items-center gap-2">
            {/* Search */}
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ws-400 pointer-events-none" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search decisions…"
                className="h-7 pl-7 pr-3 text-xs rounded-lg border border-ws-200 bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 w-44 transition-all"
              />
            </div>

            {/* Status filter */}
            <div ref={filterRef} className="relative">
              <button
                onClick={() => setFilterOpen(v => !v)}
                className="flex items-center gap-1.5 h-7 px-2.5 rounded-lg border border-ws-200 bg-white text-xs text-ws-600 hover:border-ws-300 font-medium"
              >
                {statusLabels[status]}
                <ChevronDown size={11} className={cn('text-ws-400 transition-transform', filterOpen && 'rotate-180')} />
              </button>
              {filterOpen && (
                <div className="absolute right-0 top-full mt-1 z-30 bg-white border border-ws-200 rounded-xl shadow-lg py-1 min-w-[130px] rp-fade-in">
                  {ALL_STATUSES.map(s => (
                    <button
                      key={s}
                      onClick={() => { setStatus(s); setFilterOpen(false) }}
                      className={cn('w-full text-left px-3 py-1.5 text-xs transition-colors', s === status ? 'text-brand-600 font-semibold bg-brand-50' : 'text-ws-600 hover:bg-ws-50')}
                    >
                      {statusLabels[s]}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </CardHeader>

        <div className="overflow-x-auto mt-4">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-ws-100">
                <th className="text-left px-5 py-3"><SortBtn k="title" label="Decision" /></th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-ws-500">Owner</th>
                <th className="text-left px-4 py-3"><SortBtn k="date" label="Date" /></th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-ws-500">Status</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-ws-500">Priority</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-ws-500">Teams</th>
                <th className="text-left px-4 py-3"><SortBtn k="stakeholderCount" label="Stakeholders" /></th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-sm text-ws-400">
                    No decisions match your filters.
                  </td>
                </tr>
              )}
              {rows.map((d, i) => {
                const sc = statusConfig[d.status]
                const pc = priorityConfig[d.priority]
                return (
                  <tr
                    key={d.id}
                    className={cn('border-b border-ws-50 hover:bg-ws-50 transition-colors cursor-pointer', i === rows.length - 1 && 'border-none')}
                    onClick={() => setSelected(d)}
                  >
                    <td className="px-5 py-3.5 max-w-[240px]">
                      <div className="font-medium text-ws-900 truncate">{d.title}</div>
                      <div className="text-xs text-ws-400">{d.id}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <Avatar name={d.owner} size="xs" />
                        <div>
                          <div className="text-xs font-medium text-ws-700 whitespace-nowrap">{d.owner}</div>
                          <div className="text-xs text-ws-400">{d.ownerRole}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-ws-500 whitespace-nowrap">{formatDate(d.date)}</td>
                    <td className="px-4 py-3.5">
                      <Badge variant={sc.variant} size="sm" dot>{sc.label}</Badge>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant={pc.variant} size="sm">{pc.label}</Badge>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1 max-w-[160px]">
                        {d.affectedTeams.slice(0, 2).map(t => (
                          <span key={t} className="text-[10px] px-1.5 py-0.5 bg-ws-100 text-ws-500 rounded-full">{t}</span>
                        ))}
                        {d.affectedTeams.length > 2 && (
                          <span className="text-[10px] px-1.5 py-0.5 bg-ws-100 text-ws-500 rounded-full">+{d.affectedTeams.length - 2}</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-ws-700">{d.stakeholderCount}</td>
                    <td className="px-4 py-3.5">
                      <button
                        onClick={e => { e.stopPropagation(); setSelected(d) }}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-ws-400 hover:text-brand-600 hover:bg-brand-50 transition-colors"
                        aria-label="View details"
                      >
                        <Eye size={14} />
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {selected && <DecisionDetail decision={selected} onClose={() => setSelected(null)} />}
    </>
  )
}
