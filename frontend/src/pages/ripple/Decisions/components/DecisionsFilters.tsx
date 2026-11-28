import React from 'react'
import { Search, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { DECISION_CATEGORIES } from '../data'

export interface FilterState {
  search: string
  status: string
  priority: string
  category: string
  dateRange: string
}

interface DecisionsFiltersProps {
  filters: FilterState
  onChange: (next: FilterState) => void
  onClear: () => void
  totalFiltered: number
  totalCount: number
}

export const DecisionsFilters: React.FC<DecisionsFiltersProps> = ({
  filters,
  onChange,
  onClear,
  totalFiltered,
  totalCount,
}) => {
  const hasActiveFilters =
    filters.search !== '' ||
    filters.status !== 'all' ||
    filters.priority !== 'all' ||
    filters.category !== 'all' ||
    filters.dateRange !== 'all'

  const selectClass =
    'h-8 px-2.5 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-700 hover:border-ws-300 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 transition-colors'

  return (
    <div className="bg-white border border-ws-200 rounded-xl p-4 mb-5 space-y-3 shadow-xs">
      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
        {/* Search */}
        <div className="relative flex-1 min-w-[220px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ws-400 pointer-events-none" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => onChange({ ...filters, search: e.target.value })}
            placeholder="Search by title, ID, or owner…"
            className="w-full h-8 pl-8 pr-3 rounded-lg border border-ws-200 bg-ws-50/50 text-xs text-ws-900 placeholder:text-ws-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 transition-all"
          />
        </div>

        {/* Dropdown filters */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by status"
            value={filters.status}
            onChange={(e) => onChange({ ...filters, status: e.target.value })}
            className={selectClass}
          >
            <option value="all">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="pending_approval">Pending Approval</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="reversed">Reversed</option>
          </select>

          <select
            aria-label="Filter by priority"
            value={filters.priority}
            onChange={(e) => onChange({ ...filters, priority: e.target.value })}
            className={selectClass}
          >
            <option value="all">All Priorities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <select
            aria-label="Filter by category"
            value={filters.category}
            onChange={(e) => onChange({ ...filters, category: e.target.value })}
            className={selectClass}
          >
            <option value="all">All Categories</option>
            {DECISION_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by date range"
            value={filters.dateRange}
            onChange={(e) => onChange({ ...filters, dateRange: e.target.value })}
            className={selectClass}
          >
            <option value="all">All Dates</option>
            <option value="7d">Last 7 days</option>
            <option value="14d">Last 14 days</option>
            <option value="30d">Last 30 days</option>
          </select>

          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              leadingIcon={<X size={13} />}
              onClick={onClear}
              className="text-ws-500 hover:text-ws-800"
            >
              Clear filters
            </Button>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-ws-400 pt-1 border-t border-ws-100">
        <span>
          Showing <strong className="text-ws-700">{totalFiltered}</strong> of{' '}
          <strong className="text-ws-700">{totalCount}</strong> decisions
        </span>
        <span>Demonstration data · Frontend workflow simulation</span>
      </div>
    </div>
  )
}
