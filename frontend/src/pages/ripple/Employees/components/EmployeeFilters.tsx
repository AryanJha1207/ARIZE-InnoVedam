import React from 'react'
import { Search, X, ChevronDown, LayoutGrid, List } from 'lucide-react'
import type { EmployeeRole, EmploymentStatus } from '../data'
import { DEPARTMENTS } from '../data'

export type ViewMode = 'table' | 'cards'

interface Props {
  search: string
  onSearch: (v: string) => void
  teamFilter: string
  onTeamFilter: (v: string) => void
  departmentFilter: string
  onDepartmentFilter: (v: string) => void
  roleFilter: EmployeeRole | 'all'
  onRoleFilter: (v: EmployeeRole | 'all') => void
  statusFilter: EmploymentStatus | 'all'
  onStatusFilter: (v: EmploymentStatus | 'all') => void
  availableTeams: { id: string; name: string }[]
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

export const EmployeeFilters: React.FC<Props> = ({
  search,
  onSearch,
  teamFilter,
  onTeamFilter,
  departmentFilter,
  onDepartmentFilter,
  roleFilter,
  onRoleFilter,
  statusFilter,
  onStatusFilter,
  availableTeams,
  viewMode,
  onViewMode,
  onClear,
  hasFilters,
}) => (
  <div className="flex flex-wrap items-center gap-3">
    {/* Search Input */}
    <div className="relative flex-1 min-w-56">
      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ws-400 pointer-events-none">
        <Search className="w-4 h-4" />
      </span>
      <input
        type="text"
        placeholder="Search employees by name, ID or email…"
        value={search}
        onChange={(e) => onSearch(e.target.value)}
        className="w-full h-9 pl-9 pr-3 rounded-lg border border-ws-200 bg-white text-xs text-ws-900 placeholder:text-ws-400 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 shadow-2xs transition-colors"
      />
    </div>

    {/* Filter: Department */}
    <FilterSelect
      label="Department"
      value={departmentFilter}
      options={DEPARTMENTS.map((d) => ({ value: d, label: d }))}
      onChange={onDepartmentFilter}
    />

    {/* Filter: Team */}
    <FilterSelect
      label="Team"
      value={teamFilter}
      options={availableTeams.map((t) => ({ value: t.name, label: t.name }))}
      onChange={onTeamFilter}
    />

    {/* Filter: Role */}
    <FilterSelect
      label="Role"
      value={roleFilter}
      options={[
        { value: 'Executive', label: 'Executive' },
        { value: 'Manager', label: 'Manager' },
        { value: 'Lead', label: 'Lead' },
        { value: 'Specialist', label: 'Specialist' },
        { value: 'Associate', label: 'Associate' },
      ]}
      onChange={(v) => onRoleFilter(v as EmployeeRole | 'all')}
    />

    {/* Filter: Status */}
    <FilterSelect
      label="Status"
      value={statusFilter}
      options={[
        { value: 'active', label: 'Active' },
        { value: 'on_leave', label: 'On Leave' },
        { value: 'pending', label: 'Pending' },
        { value: 'offboarded', label: 'Offboarded' },
      ]}
      onChange={(v) => onStatusFilter(v as EmploymentStatus | 'all')}
    />

    {/* View Switcher: Table vs Cards */}
    <div className="flex items-center rounded-lg border border-ws-200 bg-white overflow-hidden shadow-2xs">
      <button
        onClick={() => onViewMode('table')}
        title="Table View"
        className={`p-2 transition-colors ${
          viewMode === 'table' ? 'bg-brand-50 text-brand-700' : 'text-ws-500 hover:bg-ws-50'
        }`}
      >
        <List className="w-4 h-4" />
      </button>
      <button
        onClick={() => onViewMode('cards')}
        title="Card View"
        className={`p-2 transition-colors ${
          viewMode === 'cards' ? 'bg-brand-50 text-brand-700' : 'text-ws-500 hover:bg-ws-50'
        }`}
      >
        <LayoutGrid className="w-4 h-4" />
      </button>
    </div>

    {/* Clear all filters */}
    {hasFilters && (
      <button
        onClick={onClear}
        className="flex items-center gap-1 text-xs text-ws-500 hover:text-red-600 transition-colors font-medium ml-1"
      >
        <X className="w-3.5 h-3.5" /> Clear
      </button>
    )}
  </div>
)
