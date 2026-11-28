import React, { useState } from 'react'
import { ChevronDown, ChevronRight, Network, ArrowRight } from 'lucide-react'
import { Avatar } from '@/components/ui'
import type { EmployeeRecord, TeamRecord } from '../data'
import { DEPARTMENTS } from '../data'

interface Props {
  employees: EmployeeRecord[]
  teams: TeamRecord[]
  onSelectEmployee: (emp: EmployeeRecord) => void
  onSelectTeam: (team: TeamRecord) => void
}

export const OrgChartView: React.FC<Props> = ({
  employees,
  teams,
  onSelectEmployee,
  onSelectTeam,
}) => {
  const [collapsedDepts, setCollapsedDepts] = useState<Record<string, boolean>>({})

  const toggleDept = (dept: string) => {
    setCollapsedDepts((prev) => ({ ...prev, [dept]: !prev[dept] }))
  }

  // Group teams by department
  const deptsWithTeams = DEPARTMENTS.map((dept) => {
    const deptTeams = teams.filter((t) => t.department === dept)
    const deptEmployees = employees.filter((e) => e.department === dept)
    return {
      department: dept,
      teams: deptTeams,
      employeeCount: deptEmployees.length,
    }
  }).filter((d) => d.teams.length > 0 || d.employeeCount > 0)

  return (
    <div className="space-y-4">
      {/* Intro Box */}
      <div className="p-4 bg-brand-50/50 border border-brand-100 rounded-xl text-xs text-brand-900 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Network className="w-5 h-5 text-brand-600 shrink-0" />
          <div>
            <p className="font-semibold text-brand-900">Interactive Hierarchy Explorer</p>
            <p className="text-brand-700 mt-0.5">
              Explore reporting lines: <strong>Department → Teams → Employees</strong>. Click on any team or employee to inspect their responsibilities and active decision impacts.
            </p>
          </div>
        </div>
      </div>

      {/* Department Tree Accordion */}
      <div className="space-y-4">
        {deptsWithTeams.map((deptData) => {
          const isCollapsed = Boolean(collapsedDepts[deptData.department])

          return (
            <div
              key={deptData.department}
              className="bg-white rounded-xl border border-ws-100 overflow-hidden shadow-xs"
            >
              {/* Department Header */}
              <button
                onClick={() => toggleDept(deptData.department)}
                className="w-full px-5 py-4 bg-ws-50 hover:bg-ws-100/70 border-b border-ws-100 flex items-center justify-between text-left transition-colors"
              >
                <div className="flex items-center gap-3">
                  {isCollapsed ? (
                    <ChevronRight className="w-4 h-4 text-ws-400 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-ws-400 shrink-0" />
                  )}
                  <div>
                    <h3 className="text-sm font-bold text-ws-900">{deptData.department}</h3>
                    <p className="text-xs text-ws-500 mt-0.5">
                      {deptData.teams.length} {deptData.teams.length === 1 ? 'team' : 'teams'} ·{' '}
                      {deptData.employeeCount} {deptData.employeeCount === 1 ? 'person' : 'people'}
                    </p>
                  </div>
                </div>

                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-white border border-ws-200 text-ws-600">
                  {deptData.teams.length} Teams
                </span>
              </button>

              {/* Department Content: Teams & Members */}
              {!isCollapsed && (
                <div className="p-5 space-y-4">
                  {deptData.teams.length === 0 ? (
                    <p className="text-xs text-ws-400 italic">No formal teams established under this department yet.</p>
                  ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {deptData.teams.map((team) => {
                        const teamMembers = employees.filter(
                          (e) => e.teamId === team.id || e.team === team.name
                        )

                        return (
                          <div
                            key={team.id}
                            className="rounded-xl border border-ws-150 p-4 bg-white hover:border-brand-300 transition-colors flex flex-col justify-between"
                          >
                            <div>
                              {/* Team Node Header */}
                              <div className="flex items-start justify-between gap-2 mb-2">
                                <div>
                                  <span className="font-mono text-[10px] text-ws-400">{team.id}</span>
                                  <h4 className="text-xs font-bold text-ws-900">{team.name}</h4>
                                </div>
                                <button
                                  onClick={() => onSelectTeam(team)}
                                  className="text-[11px] font-semibold text-brand-600 hover:text-brand-800 flex items-center gap-1 hover:underline"
                                >
                                  Team Details <ArrowRight className="w-3 h-3" />
                                </button>
                              </div>

                              {/* Leader Card */}
                              <div className="p-2.5 rounded-lg bg-ws-50 border border-ws-100 flex items-center justify-between text-xs mb-3">
                                <div className="flex items-center gap-2">
                                  <Avatar name={team.leaderName} size="xs" />
                                  <div>
                                    <p className="font-semibold text-ws-800">{team.leaderName}</p>
                                    <p className="text-[10px] text-ws-400">{team.leaderRole}</p>
                                  </div>
                                </div>
                                <span className="text-[9px] font-semibold text-purple-700 bg-purple-50 px-1.5 py-0.2 rounded border border-purple-200">
                                  Leader
                                </span>
                              </div>

                              {/* Member Avatars and List */}
                              <div className="space-y-1.5">
                                <p className="text-[10px] uppercase font-semibold text-ws-400 tracking-wider">
                                  Members ({teamMembers.length})
                                </p>
                                <div className="space-y-1">
                                  {teamMembers.map((member) => (
                                    <button
                                      key={member.id}
                                      onClick={() => onSelectEmployee(member)}
                                      className="w-full px-2 py-1.5 rounded-lg hover:bg-ws-50 flex items-center justify-between text-left transition-colors group/item"
                                    >
                                      <div className="flex items-center gap-2">
                                        <Avatar name={member.name} size="xs" />
                                        <div>
                                          <p className="text-xs font-medium text-ws-800 group-hover/item:text-brand-600">
                                            {member.name}
                                          </p>
                                          <p className="text-[10px] text-ws-400">{member.jobTitle}</p>
                                        </div>
                                      </div>
                                      <span className="font-mono text-[10px] text-ws-400 group-hover/item:text-ws-600">
                                        {member.id}
                                      </span>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </div>

                            {/* Impact summary chip */}
                            <div className="mt-3 pt-2 border-t border-ws-100 flex items-center justify-between text-[11px] text-ws-500">
                              <span>Impact footprint:</span>
                              <span className="font-semibold text-brand-700">
                                {team.impactSummary.activeDecisions} Decisions · {team.impactSummary.affectedWorkItems} Work items
                              </span>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
