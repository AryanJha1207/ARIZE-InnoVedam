import React, { useState } from 'react'
import { UserPlus, Users, Download, ChevronDown, Network, LayoutGrid, List } from 'lucide-react'
import { Button } from '@/components/ui'
import type { EmployeeRecord, TeamRecord } from '../data'
import { exportEmployeesCSV, exportTeamsCSV } from '../utils'

export type ActiveTab = 'employees' | 'teams' | 'org_chart'

interface Props {
  activeTab: ActiveTab
  onTabChange: (tab: ActiveTab) => void
  onAddEmployee: () => void
  onCreateTeam: () => void
  employees: EmployeeRecord[]
  teams: TeamRecord[]
}

export const EmployeesHeader: React.FC<Props> = ({
  activeTab,
  onTabChange,
  onAddEmployee,
  onCreateTeam,
  employees,
  teams,
}) => {
  const [showExportMenu, setShowExportMenu] = useState(false)

  return (
    <div className="flex flex-col gap-4">
      {/* Top row */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-ws-900 tracking-tight">Employees & Teams</h1>
          <p className="mt-0.5 text-sm text-ws-500">
            Understand your organizational structure, people, teams and responsibilities.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Export Dropdown */}
          <div className="relative">
            <Button
              variant="secondary"
              size="sm"
              leadingIcon={<Download className="w-3.5 h-3.5" />}
              trailingIcon={<ChevronDown className="w-3.5 h-3.5" />}
              onClick={() => setShowExportMenu(!showExportMenu)}
            >
              Export
            </Button>
            {showExportMenu && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={() => setShowExportMenu(false)}
                />
                <div className="absolute right-0 mt-1 w-48 rounded-lg border border-ws-200 bg-white py-1 shadow-lg z-30 text-xs">
                  <button
                    onClick={() => {
                      exportEmployeesCSV(employees)
                      setShowExportMenu(false)
                    }}
                    className="w-full px-3 py-2 text-left text-ws-700 hover:bg-ws-50 flex items-center justify-between"
                  >
                    <span>Export Employees CSV</span>
                    <span className="text-ws-400 font-mono text-[10px]">{employees.length}</span>
                  </button>
                  <button
                    onClick={() => {
                      exportTeamsCSV(teams)
                      setShowExportMenu(false)
                    }}
                    className="w-full px-3 py-2 text-left text-ws-700 hover:bg-ws-50 flex items-center justify-between"
                  >
                    <span>Export Teams CSV</span>
                    <span className="text-ws-400 font-mono text-[10px]">{teams.length}</span>
                  </button>
                </div>
              </>
            )}
          </div>

          <Button
            variant="secondary"
            size="sm"
            leadingIcon={<Users className="w-3.5 h-3.5" />}
            onClick={onCreateTeam}
          >
            Create Team
          </Button>

          <Button
            variant="primary"
            size="sm"
            leadingIcon={<UserPlus className="w-3.5 h-3.5" />}
            onClick={onAddEmployee}
          >
            Add Employee
          </Button>
        </div>
      </div>

      {/* Primary Module Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-ws-200 pb-px">
        <button
          onClick={() => onTabChange('employees')}
          className={`flex items-center gap-2 px-3 py-2 text-sm font-medium border-b-2 transition-all -mb-px ${
            activeTab === 'employees'
              ? 'border-brand-600 text-brand-700 font-semibold'
              : 'border-transparent text-ws-500 hover:text-ws-800 hover:border-ws-300'
          }`}
        >
          <List className="w-4 h-4" />
          <span>Employees Directory</span>
          <span className="ml-1 text-xs px-2 py-0.5 rounded-full bg-ws-100 text-ws-600 font-semibold">
            {employees.length}
          </span>
        </button>

        <button
          onClick={() => onTabChange('teams')}
          className={`flex items-center gap-2 px-3 py-2 text-sm font-medium border-b-2 transition-all -mb-px ${
            activeTab === 'teams'
              ? 'border-brand-600 text-brand-700 font-semibold'
              : 'border-transparent text-ws-500 hover:text-ws-800 hover:border-ws-300'
          }`}
        >
          <LayoutGrid className="w-4 h-4" />
          <span>Teams Directory</span>
          <span className="ml-1 text-xs px-2 py-0.5 rounded-full bg-ws-100 text-ws-600 font-semibold">
            {teams.length}
          </span>
        </button>

        <button
          onClick={() => onTabChange('org_chart')}
          className={`flex items-center gap-2 px-3 py-2 text-sm font-medium border-b-2 transition-all -mb-px ${
            activeTab === 'org_chart'
              ? 'border-brand-600 text-brand-700 font-semibold'
              : 'border-transparent text-ws-500 hover:text-ws-800 hover:border-ws-300'
          }`}
        >
          <Network className="w-4 h-4" />
          <span>Organizational Hierarchy</span>
        </button>
      </div>
    </div>
  )
}
