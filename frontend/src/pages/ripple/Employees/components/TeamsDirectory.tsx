import React, { useState, useMemo } from 'react'
import { Search, ChevronDown, Users, Edit, Eye, X } from 'lucide-react'
import { Avatar } from '@/components/ui'
import type { TeamRecord, EmployeeRecord, TeamStatus } from '../data'
import { DEPARTMENTS } from '../data'
import { TEAM_STATUS_CONFIG } from '../utils'

interface Props {
  teams: TeamRecord[]
  employees: EmployeeRecord[]
  onSelectTeam: (team: TeamRecord) => void
  onEditTeam: (team: TeamRecord) => void
}

export const TeamsDirectory: React.FC<Props> = ({
  teams,
  employees,
  onSelectTeam,
  onEditTeam,
}) => {
  const [search, setSearch] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<TeamStatus | 'all'>('all')

  const filteredTeams = useMemo(() => {
    return teams.filter((t) => {
      const q = search.toLowerCase()
      const matchSearch =
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        t.leaderName.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)

      const matchDept = departmentFilter === 'all' || t.department === departmentFilter
      const matchStatus = statusFilter === 'all' || t.status === statusFilter

      return matchSearch && matchDept && matchStatus
    })
  }, [teams, search, departmentFilter, statusFilter])

  const hasFilters = search.trim() !== '' || departmentFilter !== 'all' || statusFilter !== 'all'

  const clearFilters = () => {
    setSearch('')
    setDepartmentFilter('all')
    setStatusFilter('all')
  }

  return (
    <div className="space-y-4">
      {/* Search & Filter Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-56">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ws-400 pointer-events-none">
            <Search className="w-4 h-4" />
          </span>
          <input
            type="text"
            placeholder="Search teams by name, ID or leader…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-9 pl-9 pr-3 rounded-lg border border-ws-200 bg-white text-xs text-ws-900 placeholder:text-ws-400 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 shadow-2xs transition-colors"
          />
        </div>

        {/* Filter Department */}
        <div className="relative">
          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="appearance-none h-9 pl-3 pr-8 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-700 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 cursor-pointer shadow-2xs"
          >
            <option value="all">Department: All</option>
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2 top-2.5 w-3.5 h-3.5 text-ws-400" />
        </div>

        {/* Filter Status */}
        <div className="relative">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as TeamStatus | 'all')}
            className="appearance-none h-9 pl-3 pr-8 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-700 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 cursor-pointer shadow-2xs"
          >
            <option value="all">Status: All</option>
            <option value="active">Active</option>
            <option value="reorganizing">Reorganizing</option>
            <option value="draft">Draft</option>
          </select>
          <ChevronDown className="pointer-events-none absolute right-2 top-2.5 w-3.5 h-3.5 text-ws-400" />
        </div>

        {hasFilters && (
          <button
            onClick={clearFilters}
            className="flex items-center gap-1 text-xs text-ws-500 hover:text-red-600 transition-colors font-medium ml-1"
          >
            <X className="w-3.5 h-3.5" /> Clear
          </button>
        )}
      </div>

      {/* Grid of Team Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredTeams.length === 0 ? (
          <div className="col-span-full py-16 text-center text-ws-400 bg-white rounded-xl border border-ws-100">
            No teams match the current filters.
          </div>
        ) : (
          filteredTeams.map((team) => {
            const sc = TEAM_STATUS_CONFIG[team.status]
            const teamMembers = employees.filter((e) => e.teamId === team.id || e.team === team.name)

            return (
              <div
                key={team.id}
                onClick={() => onSelectTeam(team)}
                className="bg-white rounded-xl border border-ws-100 p-5 shadow-xs hover:shadow-md transition-all hover:-translate-y-0.5 cursor-pointer flex flex-col justify-between group"
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <span className="font-mono text-[10px] text-ws-400 font-semibold">{team.id}</span>
                      <h3 className="font-bold text-ws-900 group-hover:text-brand-700 transition-colors text-sm mt-0.5">
                        {team.name}
                      </h3>
                      <p className="text-[11px] text-ws-500 font-medium">{team.department}</p>
                    </div>

                    <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold border shrink-0 ${sc.badgeClass}`}>
                      {sc.label}
                    </span>
                  </div>

                  {/* Description */}
                  <p className="text-xs text-ws-600 line-clamp-2 mt-2 leading-relaxed">
                    {team.description}
                  </p>

                  {/* Leader Info */}
                  <div className="mt-4 p-2.5 rounded-lg bg-ws-50 flex items-center justify-between border border-ws-100">
                    <div className="flex items-center gap-2">
                      <Avatar name={team.leaderName} size="sm" />
                      <div>
                        <p className="text-xs font-semibold text-ws-900">{team.leaderName}</p>
                        <p className="text-[10px] text-ws-400">{team.leaderRole}</p>
                      </div>
                    </div>
                    <span className="text-[10px] font-semibold text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                      Team Leader
                    </span>
                  </div>

                  {/* Impact & Responsibilities summary */}
                  <div className="mt-4 grid grid-cols-2 gap-2 text-center text-xs">
                    <div className="p-2 rounded-lg bg-brand-50/50 border border-brand-100">
                      <p className="text-[10px] text-brand-600 font-semibold uppercase">Decisions Impacted</p>
                      <p className="text-base font-bold text-brand-900 mt-0.5">
                        {team.impactSummary.activeDecisions}
                      </p>
                    </div>
                    <div className="p-2 rounded-lg bg-ws-50 border border-ws-100">
                      <p className="text-[10px] text-ws-500 font-semibold uppercase">Work Items</p>
                      <p className="text-base font-bold text-ws-900 mt-0.5">
                        {team.impactSummary.affectedWorkItems}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Card Footer */}
                <div className="mt-4 pt-3 border-t border-ws-100 flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs text-ws-600 font-medium">
                    <Users className="w-3.5 h-3.5 text-ws-400" />
                    <span>{teamMembers.length} {teamMembers.length === 1 ? 'member' : 'members'}</span>
                  </div>

                  <div
                    className="flex items-center gap-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      onClick={() => onEditTeam(team)}
                      title="Edit Team"
                      className="p-1 text-ws-400 hover:text-ws-700 rounded transition-colors"
                    >
                      <Edit className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onSelectTeam(team)}
                      title="View Details"
                      className="p-1 text-ws-400 hover:text-brand-600 rounded transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
