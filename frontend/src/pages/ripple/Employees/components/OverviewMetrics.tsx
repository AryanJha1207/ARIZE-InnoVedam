import React from 'react'
import { Users, Network, ShieldCheck, UserCheck } from 'lucide-react'
import type { EmployeeRecord, TeamRecord } from '../data'

interface Props {
  employees: EmployeeRecord[]
  teams: TeamRecord[]
}

const MetricCard: React.FC<{
  icon: React.FC<{ className?: string }>
  label: string
  value: number
  sub: string
  accent: string
}> = ({ icon: Icon, label, value, sub, accent }) => (
  <div className="bg-white rounded-xl border border-ws-100 p-5 shadow-xs flex items-start gap-4">
    <div className={`p-2.5 rounded-lg ${accent}`}>
      <Icon className="w-5 h-5 text-current" />
    </div>
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-ws-500">{label}</p>
      <p className="text-2xl font-bold text-ws-900 mt-0.5">{value}</p>
      <p className="text-xs text-ws-400 mt-0.5">{sub}</p>
    </div>
  </div>
)

export const OverviewMetrics: React.FC<Props> = ({ employees, teams }) => {
  const totalEmployees = employees.length
  const activeTeams = teams.filter((t) => t.status === 'active').length
  const teamLeaders = new Set(teams.map((t) => t.leaderId).filter(Boolean)).size
  const unassignedEmployees = employees.filter(
    (e) => e.teamId === 'TM-UNASSIGNED' || e.team === 'Unassigned' || !e.team
  ).length

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <MetricCard
        icon={Users}
        label="Total Employees"
        value={totalEmployees}
        sub="across 9 departments"
        accent="bg-brand-50 text-brand-600"
      />
      <MetricCard
        icon={Network}
        label="Active Teams"
        value={activeTeams}
        sub={`${teams.length} teams configured`}
        accent="bg-blue-50 text-blue-600"
      />
      <MetricCard
        icon={UserCheck}
        label="Team Leaders"
        value={teamLeaders}
        sub="executive & team leads"
        accent="bg-purple-50 text-purple-600"
      />
      <MetricCard
        icon={ShieldCheck}
        label="Unassigned Employees"
        value={unassignedEmployees}
        sub={unassignedEmployees === 0 ? 'All mapped to teams' : 'Pending team allocation'}
        accent="bg-amber-50 text-amber-600"
      />
    </div>
  )
}
