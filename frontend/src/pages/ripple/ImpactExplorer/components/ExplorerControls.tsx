import React from 'react'
import { Search, X, Layers } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'

export interface ExplorerFilterState {
  search: string
  team: string
  employee: string
  severity: string
  impactType: string
  showEmployees: boolean
}

interface ExplorerControlsProps {
  filters: ExplorerFilterState
  teams: string[]
  employees: string[]
  onChange: (next: ExplorerFilterState) => void
  onClear: () => void
}

export const ExplorerControls: React.FC<ExplorerControlsProps> = ({
  filters,
  teams,
  employees,
  onChange,
  onClear,
}) => {
  const hasFilters =
    filters.search !== '' ||
    filters.team !== 'all' ||
    filters.employee !== 'all' ||
    filters.severity !== 'all' ||
    filters.impactType !== 'all' ||
    !filters.showEmployees

  const selectClass =
    'h-8 px-2.5 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-700 hover:border-ws-300 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500'

  return (
    <div className="bg-white border border-ws-200 rounded-xl p-3.5 mb-4 space-y-3 shadow-xs">
      <div className="flex flex-col xl:flex-row xl:items-center gap-3">
        {/* Search */}
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ws-400 pointer-events-none" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => onChange({ ...filters, search: e.target.value })}
            placeholder="Search graph nodes (work item, team, employee)…"
            className="w-full h-8 pl-8 pr-3 rounded-lg border border-ws-200 bg-ws-50/50 text-xs text-ws-900 placeholder:text-ws-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500"
          />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by team"
            value={filters.team}
            onChange={(e) => onChange({ ...filters, team: e.target.value })}
            className={selectClass}
          >
            <option value="all">All Teams</option>
            {teams.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by employee"
            value={filters.employee}
            onChange={(e) => onChange({ ...filters, employee: e.target.value })}
            className={selectClass}
          >
            <option value="all">All Employees</option>
            {employees.map((emp) => (
              <option key={emp} value={emp}>
                {emp}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by impact severity"
            value={filters.severity}
            onChange={(e) => onChange({ ...filters, severity: e.target.value })}
            className={selectClass}
          >
            <option value="all">All Severities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <select
            aria-label="Filter by impact type"
            value={filters.impactType}
            onChange={(e) => onChange({ ...filters, impactType: e.target.value })}
            className={selectClass}
          >
            <option value="all">Direct &amp; Indirect</option>
            <option value="direct">Direct Impact</option>
            <option value="indirect">Indirect Impact</option>
          </select>

          <button
            type="button"
            onClick={() => onChange({ ...filters, showEmployees: !filters.showEmployees })}
            className={cn(
              'h-8 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer',
              filters.showEmployees
                ? 'bg-brand-50 border-brand-200 text-brand-700'
                : 'bg-ws-50 border-ws-200 text-ws-600 hover:border-ws-300'
            )}
          >
            <Layers size={13} />
            {filters.showEmployees ? 'Employees Expanded' : 'Employees Collapsed'}
          </button>

          {hasFilters && (
            <Button variant="ghost" size="sm" leadingIcon={<X size={13} />} onClick={onClear}>
              Clear
            </Button>
          )}
        </div>
      </div>

      {/* Classification Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-ws-100 text-[11px] text-ws-500">
        <div className="flex flex-wrap items-center gap-4">
          <span className="font-semibold text-ws-600 uppercase tracking-wider text-[10px]">
            Classification Legend:
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-0.5 bg-brand-600 inline-block" />
            Direct Impact
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-0.5 border-t-2 border-dashed border-violet-500 inline-block" />
            Indirect Impact
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-danger-500 inline-block" />
            Critical
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-warning-500 inline-block" />
            High
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-brand-500 inline-block" />
            Medium
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-ws-400 inline-block" />
            Low
          </span>
        </div>
        <span className="text-ws-400">Click any node to inspect details &amp; highlight connections</span>
      </div>
    </div>
  )
}
