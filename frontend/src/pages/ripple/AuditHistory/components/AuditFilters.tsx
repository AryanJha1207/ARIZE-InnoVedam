import React from 'react'
import { Search, ChevronDown, ArrowUpDown, X } from 'lucide-react'
import type { AuditCategory, AuditSeverity } from '../data'
import { AUDIT_CATEGORIES } from '../data'

export type SortOrder = 'newest' | 'oldest'

interface Props {
  search: string
  onSearch: (v: string) => void
  categoryFilter: AuditCategory | 'all'
  onCategoryFilter: (v: AuditCategory | 'all') => void
  actorFilter: string
  onActorFilter: (v: string) => void
  severityFilter: AuditSeverity | 'all'
  onSeverityFilter: (v: AuditSeverity | 'all') => void
  decisionFilter: string
  onDecisionFilter: (v: string) => void
  sortOrder: SortOrder
  onSortOrder: (v: SortOrder) => void
  availableActors: string[]
  availableDecisions: { id: string; name: string }[]
  hasFilters: boolean
  onClear: () => void
}

const SelectBox: React.FC<{
  label: string
  value: string
  options: { value: string; label: string }[]
  onChange: (v: string) => void
}> = ({ label, value, options, onChange }) => (
  <div className="relative">
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="appearance-none h-9 pl-3 pr-8 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-700 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 cursor-pointer shadow-2xs"
    >
      <option value="all">{label}: All</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
    <ChevronDown className="pointer-events-none absolute right-2 top-2.5 w-3.5 h-3.5 text-ws-400" />
  </div>
)

export const AuditFilters: React.FC<Props> = ({
  search,
  onSearch,
  categoryFilter,
  onCategoryFilter,
  actorFilter,
  onActorFilter,
  severityFilter,
  onSeverityFilter,
  decisionFilter,
  onDecisionFilter,
  sortOrder,
  onSortOrder,
  availableActors,
  availableDecisions,
  hasFilters,
  onClear,
}) => (
  <div className="space-y-3">
    {/* Category Pills */}
    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
      <button
        onClick={() => onCategoryFilter('all')}
        className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors shrink-0 ${
          categoryFilter === 'all'
            ? 'bg-brand-600 text-white shadow-2xs'
            : 'bg-white border border-ws-200 text-ws-600 hover:bg-ws-50'
        }`}
      >
        All Categories
      </button>
      {AUDIT_CATEGORIES.map((cat) => (
        <button
          key={cat}
          onClick={() => onCategoryFilter(cat)}
          className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors shrink-0 ${
            categoryFilter === cat
              ? 'bg-brand-600 text-white shadow-2xs'
              : 'bg-white border border-ws-200 text-ws-600 hover:bg-ws-50'
          }`}
        >
          {cat}
        </button>
      ))}
    </div>

    {/* Search + Dropdowns Row */}
    <div className="flex flex-wrap items-center gap-2.5">
      <div className="relative flex-1 min-w-60">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ws-400 pointer-events-none">
          <Search className="w-4 h-4" />
        </span>
        <input
          type="text"
          placeholder="Search by event title, actor, or event ID (e.g. AUD-2026-018)…"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          className="w-full h-9 pl-9 pr-3 rounded-lg border border-ws-200 bg-white text-xs text-ws-900 placeholder:text-ws-400 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 shadow-2xs transition-colors"
        />
      </div>

      <SelectBox
        label="Actor"
        value={actorFilter}
        options={availableActors.map((a) => ({ value: a, label: a }))}
        onChange={onActorFilter}
      />

      <SelectBox
        label="Severity"
        value={severityFilter}
        options={[
          { value: 'critical', label: 'Critical' },
          { value: 'high', label: 'High' },
          { value: 'medium', label: 'Medium' },
          { value: 'low', label: 'Low' },
        ]}
        onChange={(v) => onSeverityFilter(v as AuditSeverity | 'all')}
      />

      <SelectBox
        label="Decision"
        value={decisionFilter}
        options={availableDecisions.map((d) => ({ value: d.id, label: `${d.id} · ${d.name}` }))}
        onChange={onDecisionFilter}
      />

      {/* Sort Toggle */}
      <button
        type="button"
        onClick={() => onSortOrder(sortOrder === 'newest' ? 'oldest' : 'newest')}
        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-700 hover:bg-ws-50 shadow-2xs transition-colors"
      >
        <ArrowUpDown className="w-3.5 h-3.5 text-ws-400" />
        <span>{sortOrder === 'newest' ? 'Newest First' : 'Oldest First'}</span>
      </button>

      {hasFilters && (
        <button
          type="button"
          onClick={onClear}
          className="flex items-center gap-1 text-xs text-ws-500 hover:text-red-600 transition-colors font-medium ml-1 shrink-0 whitespace-nowrap"
        >
          <X className="w-3.5 h-3.5" /> Clear all
        </button>
      )}
    </div>
  </div>
)
