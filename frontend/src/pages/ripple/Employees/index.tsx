/**
 * RIPPLE Employees & Teams — Organizational Intelligence Management
 * -----------------------------------------------------------------
 * Enterprise organizational hierarchy, people directory, and team management.
 * Fully interactive frontend state backed by demonstration records.
 */

import React, { useState, useMemo } from 'react'
import {
  INITIAL_EMPLOYEES,
  INITIAL_TEAMS,
  type EmployeeRecord,
  type TeamRecord,
  type EmployeeRole,
  type EmploymentStatus,
} from './data'
import { EmployeesHeader, type ActiveTab } from './components/EmployeesHeader'
import { OverviewMetrics } from './components/OverviewMetrics'
import { EmployeeFilters, type ViewMode } from './components/EmployeeFilters'
import { EmployeesTable } from './components/EmployeesTable'
import { EmployeesCardGrid } from './components/EmployeesCardGrid'
import { EmployeeProfileDrawer } from './components/EmployeeProfileDrawer'
import { EmployeeModal } from './components/EmployeeModal'
import { TeamsDirectory } from './components/TeamsDirectory'
import { TeamDetailDrawer } from './components/TeamDetailDrawer'
import { TeamModal } from './components/TeamModal'
import { OrgChartView } from './components/OrgChartView'
import { useRippleToast } from '@/context/toast'

const Employees: React.FC = () => {
  const { success } = useRippleToast()

  // ── Master State ──
  const [employees, setEmployees] = useState<EmployeeRecord[]>(INITIAL_EMPLOYEES)
  const [teams, setTeams] = useState<TeamRecord[]>(INITIAL_TEAMS)

  // ── Active Navigation Tab ──
  const [activeTab, setActiveTab] = useState<ActiveTab>('employees')

  // ── Drawers & Modals ──
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeRecord | null>(null)
  const [selectedTeam, setSelectedTeam] = useState<TeamRecord | null>(null)
  const [showEmployeeModal, setShowEmployeeModal] = useState(false)
  const [employeeToEdit, setEmployeeToEdit] = useState<EmployeeRecord | null>(null)
  const [showTeamModal, setShowTeamModal] = useState(false)
  const [teamToEdit, setTeamToEdit] = useState<TeamRecord | null>(null)

  // ── Employees Directory Filters ──
  const [search, setSearch] = useState('')
  const [teamFilter, setTeamFilter] = useState('all')
  const [departmentFilter, setDepartmentFilter] = useState('all')
  const [roleFilter, setRoleFilter] = useState<EmployeeRole | 'all'>('all')
  const [statusFilter, setStatusFilter] = useState<EmploymentStatus | 'all'>('all')
  const [viewMode, setViewMode] = useState<ViewMode>('table')

  // ── Computed Employees List ──
  const filteredEmployees = useMemo(() => {
    return employees.filter((emp) => {
      const q = search.toLowerCase()
      const matchSearch =
        !q ||
        emp.name.toLowerCase().includes(q) ||
        emp.id.toLowerCase().includes(q) ||
        emp.email.toLowerCase().includes(q) ||
        emp.jobTitle.toLowerCase().includes(q)

      const matchTeam = teamFilter === 'all' || emp.team === teamFilter
      const matchDept = departmentFilter === 'all' || emp.department === departmentFilter
      const matchRole = roleFilter === 'all' || emp.role === roleFilter
      const matchStatus = statusFilter === 'all' || emp.status === statusFilter

      return matchSearch && matchTeam && matchDept && matchRole && matchStatus
    })
  }, [employees, search, teamFilter, departmentFilter, roleFilter, statusFilter])

  const hasEmployeeFilters =
    search.trim() !== '' ||
    teamFilter !== 'all' ||
    departmentFilter !== 'all' ||
    roleFilter !== 'all' ||
    statusFilter !== 'all'

  const clearEmployeeFilters = () => {
    setSearch('')
    setTeamFilter('all')
    setDepartmentFilter('all')
    setRoleFilter('all')
    setStatusFilter('all')
  }

  // ── Handlers: Employee CRUD ──
  const handleOpenAddEmployee = () => {
    setEmployeeToEdit(null)
    setShowEmployeeModal(true)
  }

  const handleOpenEditEmployee = (emp: EmployeeRecord) => {
    setEmployeeToEdit(emp)
    setShowEmployeeModal(true)
  }

  const handleSaveEmployee = (empRecord: EmployeeRecord) => {
    const isExisting = employees.some((e) => e.id === empRecord.id)

    if (isExisting) {
      setEmployees((prev) => prev.map((e) => (e.id === empRecord.id ? empRecord : e)))
      if (selectedEmployee?.id === empRecord.id) {
        setSelectedEmployee(empRecord)
      }
      success('Employee Updated', `${empRecord.name} (${empRecord.id}) has been updated.`)
    } else {
      setEmployees((prev) => [empRecord, ...prev])
      // Recalculate member count for team
      setTeams((prev) =>
        prev.map((t) =>
          t.id === empRecord.teamId ? { ...t, memberCount: t.memberCount + 1 } : t
        )
      )
      success('Employee Created', `${empRecord.name} has been added to the organization.`)
    }
  }

  // ── Handlers: Team CRUD ──
  const handleOpenCreateTeam = () => {
    setTeamToEdit(null)
    setShowTeamModal(true)
  }

  const handleOpenEditTeam = (team: TeamRecord) => {
    setTeamToEdit(team)
    setShowTeamModal(true)
  }

  const handleSaveTeam = (teamRecord: TeamRecord) => {
    const isExisting = teams.some((t) => t.id === teamRecord.id)

    if (isExisting) {
      setTeams((prev) => prev.map((t) => (t.id === teamRecord.id ? teamRecord : t)))
      if (selectedTeam?.id === teamRecord.id) {
        setSelectedTeam(teamRecord)
      }
      success('Team Updated', `${teamRecord.name} details have been updated.`)
    } else {
      setTeams((prev) => [...prev, teamRecord])
      success('Team Created', `${teamRecord.name} (${teamRecord.id}) has been created.`)
    }
  }

  // ── Handlers: Team Membership ──
  const handleAssignMember = (teamId: string, employeeId: string) => {
    const targetTeam = teams.find((t) => t.id === teamId)
    if (!targetTeam) return

    setEmployees((prev) =>
      prev.map((e) =>
        e.id === employeeId
          ? { ...e, teamId: targetTeam.id, team: targetTeam.name, department: targetTeam.department }
          : e
      )
    )

    setTeams((prev) =>
      prev.map((t) =>
        t.id === teamId ? { ...t, memberCount: t.memberCount + 1 } : t
      )
    )

    const emp = employees.find((e) => e.id === employeeId)
    success('Member Assigned', `${emp?.name || 'Employee'} has been assigned to ${targetTeam.name}.`)
  }

  const handleRemoveMember = (employeeId: string) => {
    const emp = employees.find((e) => e.id === employeeId)
    const oldTeamId = emp?.teamId

    setEmployees((prev) =>
      prev.map((e) =>
        e.id === employeeId
          ? { ...e, teamId: 'TM-UNASSIGNED', team: 'Unassigned' }
          : e
      )
    )

    if (oldTeamId) {
      setTeams((prev) =>
        prev.map((t) =>
          t.id === oldTeamId ? { ...t, memberCount: Math.max(0, t.memberCount - 1) } : t
        )
      )
    }

    success('Member Unassigned', `${emp?.name || 'Employee'} removed from team and moved to Unassigned.`)
  }

  const handleChangeLeader = (teamId: string, leaderId: string) => {
    const newLeader = employees.find((e) => e.id === leaderId)
    if (!newLeader) return

    setTeams((prev) =>
      prev.map((t) =>
        t.id === teamId
          ? {
              ...t,
              leaderId: newLeader.id,
              leaderName: newLeader.name,
              leaderRole: newLeader.jobTitle,
            }
          : t
      )
    )

    // Ensure leader is mapped to this team
    setEmployees((prev) =>
      prev.map((e) =>
        e.id === leaderId
          ? { ...e, teamId, team: teams.find((t) => t.id === teamId)?.name || e.team }
          : e
      )
    )

    if (selectedTeam?.id === teamId) {
      setSelectedTeam((prev) =>
        prev
          ? {
              ...prev,
              leaderId: newLeader.id,
              leaderName: newLeader.name,
              leaderRole: newLeader.jobTitle,
            }
          : null
      )
    }

    success('Team Leader Changed', `${newLeader.name} is now designated leader for the team.`)
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Demonstration Banner */}
      <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs px-4 py-2.5 rounded-lg flex items-center justify-between">
        <div>
          <span className="font-semibold">Demonstration Data</span> — Synthesized organizational records aligned with RIPPLE decisions, tasks, and role-based clearance policies.
        </div>
        <span className="font-mono text-[11px] text-amber-700 font-medium">PS-02: Ripple Intelligence</span>
      </div>

      {/* Page Header */}
      <EmployeesHeader
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onAddEmployee={handleOpenAddEmployee}
        onCreateTeam={handleOpenCreateTeam}
        employees={employees}
        teams={teams}
      />

      {/* High-Level Overview Metrics */}
      <OverviewMetrics employees={employees} teams={teams} />

      {/* ── VIEW 1: EMPLOYEES DIRECTORY ── */}
      {activeTab === 'employees' && (
        <div className="space-y-4">
          <EmployeeFilters
            search={search}
            onSearch={setSearch}
            teamFilter={teamFilter}
            onTeamFilter={setTeamFilter}
            departmentFilter={departmentFilter}
            onDepartmentFilter={setDepartmentFilter}
            roleFilter={roleFilter}
            onRoleFilter={setRoleFilter}
            statusFilter={statusFilter}
            onStatusFilter={setStatusFilter}
            availableTeams={teams.map((t) => ({ id: t.id, name: t.name }))}
            viewMode={viewMode}
            onViewMode={setViewMode}
            onClear={clearEmployeeFilters}
            hasFilters={hasEmployeeFilters}
          />

          {hasEmployeeFilters && (
            <p className="text-xs text-ws-500 font-medium">
              Showing <span className="font-bold text-ws-800">{filteredEmployees.length}</span> of{' '}
              {employees.length} employees
            </p>
          )}

          {viewMode === 'table' ? (
            <EmployeesTable
              employees={filteredEmployees}
              onSelectEmployee={setSelectedEmployee}
              onEditEmployee={handleOpenEditEmployee}
            />
          ) : (
            <EmployeesCardGrid
              employees={filteredEmployees}
              onSelectEmployee={setSelectedEmployee}
              onEditEmployee={handleOpenEditEmployee}
            />
          )}
        </div>
      )}

      {/* ── VIEW 2: TEAMS DIRECTORY ── */}
      {activeTab === 'teams' && (
        <TeamsDirectory
          teams={teams}
          employees={employees}
          onSelectTeam={setSelectedTeam}
          onEditTeam={handleOpenEditTeam}
        />
      )}

      {/* ── VIEW 3: ORGANIZATIONAL HIERARCHY ── */}
      {activeTab === 'org_chart' && (
        <OrgChartView
          employees={employees}
          teams={teams}
          onSelectEmployee={setSelectedEmployee}
          onSelectTeam={setSelectedTeam}
        />
      )}

      {/* ── DRAWERS & MODALS ── */}
      {/* Employee Profile Drawer */}
      <EmployeeProfileDrawer
        employee={selectedEmployee}
        onClose={() => setSelectedEmployee(null)}
        onEdit={handleOpenEditEmployee}
        onSelectManager={(mgrId) => {
          const mgr = employees.find((e) => e.id === mgrId)
          if (mgr) setSelectedEmployee(mgr)
        }}
      />

      {/* Team Detail Drawer */}
      <TeamDetailDrawer
        team={selectedTeam}
        allEmployees={employees}
        onClose={() => setSelectedTeam(null)}
        onEditTeam={handleOpenEditTeam}
        onAssignMember={handleAssignMember}
        onRemoveMember={handleRemoveMember}
        onChangeLeader={handleChangeLeader}
        onSelectEmployee={setSelectedEmployee}
      />

      {/* Add / Edit Employee Modal */}
      <EmployeeModal
        open={showEmployeeModal}
        onClose={() => {
          setShowEmployeeModal(false)
          setEmployeeToEdit(null)
        }}
        onSave={handleSaveEmployee}
        initialEmployee={employeeToEdit}
        existingEmployees={employees}
        availableTeams={teams}
      />

      {/* Create / Edit Team Modal */}
      <TeamModal
        open={showTeamModal}
        onClose={() => {
          setShowTeamModal(false)
          setTeamToEdit(null)
        }}
        onSave={handleSaveTeam}
        initialTeam={teamToEdit}
        existingTeams={teams}
        availableEmployees={employees}
      />
    </div>
  )
}

export default Employees
