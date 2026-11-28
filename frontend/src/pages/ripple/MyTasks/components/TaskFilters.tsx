import React from 'react'
import { Search, X, ChevronDown } from 'lucide-react'
import type { TaskStatus, TaskPriority, TaskCategory } from '../data'
import { TASK_CATEGORIES } from '../data'

export type ViewMode = 'board' | 'list'

interface Props {
  search: string
  onSearch: (v: string) => void
  statusFilter: TaskStatus | 'all'
  onStatusFilter: (v: TaskStatus | 'all') => void
  priorityFilter: TaskPriority | 'all'
  onPriorityFilter: (v: TaskPriority | 'all') => void
  categoryFilter: TaskCategory | 'all'
  onCategoryFilter: (v: TaskCategory | 'all') => void
  viewMode: ViewMode
  onViewMode: (v: ViewMode) => void
  onClear: () => void
  hasFilters: boolean
}

const FilterSelect: React.FC<{
  label: string
  value: string
  options: { value: string; label: string }[]
  onChange: (v: string) => void
}> = ({ label, value, options, onChange }) => (
  <div className="relative">
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="appearance-none h-9 pl-3 pr-8 rounded-lg border border-ws-200 bg-white text-sm text-ws-700 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent cursor-pointer"
    >
      <option value="all">{label}: All</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
    <ChevronDown className="pointer-events-none absolute right-2 top-2.5 w-4 h-4 text-ws-400" />
  </div>
)

export const TaskFilters: React.FC<Props> = ({
  search, onSearch,
  statusFilter, onStatusFilter,
  priorityFilter, onPriorityFilter,
  categoryFilter, onCategoryFilter,
  viewMode, onViewMode,
  onClear, hasFilters,
}) => (
  <div className="flex flex-wrap items-center gap-3">
    {/* Search */}
    <div className="relative flex-1 min-w-48">
      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ws-400 pointer-events-none">
        <Search className="w-4 h-4" />
      </span>
      <input
        type="text"
        placeholder="Search tasks…"
        value={search}
        onChange={(e) => onSearch(e.target.value)}
        className="w-full h-9 pl-9 pr-3 rounded-lg border border-ws-200 bg-white text-sm text-ws-900 placeholder:text-ws-400 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 transition-colors"
      />
    </div>

    <FilterSelect
      label="Status"
      value={statusFilter}
      options={[
        { value: 'todo', label: 'To Do' },
        { value: 'in_progress', label: 'In Progress' },
        { value: 'blocked', label: 'Blocked' },
        { value: 'completed', label: 'Completed' },
      ]}
      onChange={(v) => onStatusFilter(v as TaskStatus | 'all')}
    />
    <FilterSelect
      label="Priority"
      value={priorityFilter}
      options={[
        { value: 'critical', label: 'Critical' },
        { value: 'high', label: 'High' },
        { value: 'medium', label: 'Medium' },
        { value: 'low', label: 'Low' },
      ]}
      onChange={(v) => onPriorityFilter(v as TaskPriority | 'all')}
    />
    <FilterSelect
      label="Category"
      value={categoryFilter}
      options={TASK_CATEGORIES.map((c) => ({ value: c, label: c }))}
      onChange={(v) => onCategoryFilter(v as TaskCategory | 'all')}
    />

    {/* View mode toggle */}
    <div className="flex items-center rounded-lg border border-ws-200 bg-white overflow-hidden">
      <button
        onClick={() => onViewMode('board')}
        className={`px-3 py-1.5 text-xs font-medium transition-colors ${
          viewMode === 'board' ? 'bg-brand-600 text-white' : 'text-ws-600 hover:bg-ws-50'
        }`}
      >
        Board
      </button>
      <button
        onClick={() => onViewMode('list')}
        className={`px-3 py-1.5 text-xs font-medium transition-colors ${
          viewMode === 'list' ? 'bg-brand-600 text-white' : 'text-ws-600 hover:bg-ws-50'
        }`}
      >
        List
      </button>
    </div>

    {hasFilters && (
      <button
        onClick={onClear}
        className="flex items-center gap-1 text-xs text-ws-500 hover:text-red-600 transition-colors"
      >
        <X className="w-3.5 h-3.5" /> Clear
      </button>
    )}
  </div>
)
