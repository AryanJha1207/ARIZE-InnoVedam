import React, { useState } from 'react'
import {
  X, Mail, Phone, MapPin, Calendar, CheckCircle2,
  ExternalLink, ArrowRight, Edit
} from 'lucide-react'
import { Avatar, Button } from '@/components/ui'
import { useNavigate } from 'react-router'
import type { EmployeeRecord } from '../data'
import { STATUS_CONFIG, ROLE_CONFIG, CLEARANCE_CONFIG } from '../utils'

interface Props {
  employee: EmployeeRecord | null
  onClose: () => void
  onEdit: (emp: EmployeeRecord) => void
  onSelectManager?: (managerId: string) => void
}

type TabType = 'overview' | 'tasks' | 'decisions' | 'activity'

export const EmployeeProfileDrawer: React.FC<Props> = ({
  employee,
  onClose,
  onEdit,
  onSelectManager,
}) => {
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<TabType>('overview')

  if (!employee) return null

  const sc = STATUS_CONFIG[employee.status]
  const rc = ROLE_CONFIG[employee.role]
  const cc = CLEARANCE_CONFIG[employee.clearance]

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/30 backdrop-blur-xs z-40"
        onClick={onClose}
      />

      {/* Drawer Container */}
      <div className="fixed right-0 top-0 h-full w-full max-w-xl bg-white shadow-2xl z-50 flex flex-col animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="px-6 pt-6 pb-4 border-b border-ws-100 bg-ws-50/50">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <Avatar name={employee.name} size="xl" />
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h2 className="text-lg font-bold text-ws-900">{employee.name}</h2>
                  <span className="font-mono text-xs text-ws-400 bg-white px-1.5 py-0.5 rounded border border-ws-200">
                    {employee.id}
                  </span>
                </div>
                <p className="text-xs font-medium text-ws-700">{employee.jobTitle}</p>
                <div className="flex items-center gap-2 mt-1.5">
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${sc.badgeClass}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${sc.dotClass}`} />
                    {sc.label}
                  </span>
                  <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold border ${rc.badgeClass}`}>
                    {rc.label}
                  </span>
                  <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-semibold ${cc.badgeClass}`}>
                    {cc.label} Clearance
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <Button
                variant="secondary"
                size="sm"
                leadingIcon={<Edit className="w-3.5 h-3.5" />}
                onClick={() => onEdit(employee)}
              >
                Edit
              </Button>
              <button
                onClick={onClose}
                className="p-1.5 text-ws-400 hover:text-ws-700 rounded-lg hover:bg-ws-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Subnavigation Tabs */}
          <div className="flex items-center gap-4 mt-5 border-b border-ws-200 text-xs">
            <button
              onClick={() => setActiveTab('overview')}
              className={`pb-2.5 font-medium border-b-2 transition-colors ${
                activeTab === 'overview'
                  ? 'border-brand-600 text-brand-700 font-semibold'
                  : 'border-transparent text-ws-500 hover:text-ws-800'
              }`}
            >
              Overview & Details
            </button>
            <button
              onClick={() => setActiveTab('tasks')}
              className={`pb-2.5 font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
                activeTab === 'tasks'
                  ? 'border-brand-600 text-brand-700 font-semibold'
                  : 'border-transparent text-ws-500 hover:text-ws-800'
              }`}
            >
              <span>Assigned Tasks</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-ws-100 text-ws-600">
                {employee.assignedTaskIds.length}
              </span>
            </button>
            <button
              onClick={() => setActiveTab('decisions')}
              className={`pb-2.5 font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
                activeTab === 'decisions'
                  ? 'border-brand-600 text-brand-700 font-semibold'
                  : 'border-transparent text-ws-500 hover:text-ws-800'
              }`}
            >
              <span>Related Decisions</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-ws-100 text-ws-600">
                {employee.relatedDecisionIds.length}
              </span>
            </button>
            <button
              onClick={() => setActiveTab('activity')}
              className={`pb-2.5 font-medium border-b-2 transition-colors ${
                activeTab === 'activity'
                  ? 'border-brand-600 text-brand-700 font-semibold'
                  : 'border-transparent text-ws-500 hover:text-ws-800'
              }`}
            >
              Recent Activity
            </button>
          </div>
        </div>

        {/* Drawer Body Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* TAB: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Quick Info Grid */}
              <div>
                <h4 className="text-xs font-semibold text-ws-500 uppercase tracking-wide mb-3">
                  Organizational Placement
                </h4>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="bg-ws-50 p-3 rounded-lg border border-ws-100">
                    <p className="text-ws-400 text-[10px] uppercase font-semibold">Department</p>
                    <p className="font-semibold text-ws-900 mt-0.5">{employee.department}</p>
                  </div>
                  <div className="bg-ws-50 p-3 rounded-lg border border-ws-100">
                    <p className="text-ws-400 text-[10px] uppercase font-semibold">Team</p>
                    <p className="font-semibold text-ws-900 mt-0.5">{employee.team}</p>
                    <p className="text-[10px] font-mono text-ws-400 mt-0.5">{employee.teamId}</p>
                  </div>
                  <div className="bg-ws-50 p-3 rounded-lg border border-ws-100">
                    <p className="text-ws-400 text-[10px] uppercase font-semibold">Reports To</p>
                    {employee.managerName ? (
                      <button
                        onClick={() => employee.managerId && onSelectManager?.(employee.managerId)}
                        className="font-semibold text-brand-600 hover:text-brand-800 hover:underline mt-0.5 text-left block"
                      >
                        {employee.managerName}
                      </button>
                    ) : (
                      <p className="font-semibold text-ws-700 mt-0.5">Direct Board / Top Leader</p>
                    )}
                  </div>
                  <div className="bg-ws-50 p-3 rounded-lg border border-ws-100">
                    <p className="text-ws-400 text-[10px] uppercase font-semibold">Direct Reports</p>
                    <p className="font-semibold text-ws-900 mt-0.5">
                      {employee.directReportsCount} individuals
                    </p>
                  </div>
                </div>
              </div>

              {/* Contact Information */}
              <div>
                <h4 className="text-xs font-semibold text-ws-500 uppercase tracking-wide mb-3">
                  Contact & Location
                </h4>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center gap-3 p-2.5 rounded-lg border border-ws-100">
                    <Mail className="w-4 h-4 text-ws-400" />
                    <div>
                      <p className="text-[10px] text-ws-400">Work Email</p>
                      <p className="font-medium text-ws-800">{employee.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-2.5 rounded-lg border border-ws-100">
                    <Phone className="w-4 h-4 text-ws-400" />
                    <div>
                      <p className="text-[10px] text-ws-400">Phone</p>
                      <p className="font-medium text-ws-800">{employee.phone}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-2.5 rounded-lg border border-ws-100">
                    <MapPin className="w-4 h-4 text-ws-400" />
                    <div>
                      <p className="text-[10px] text-ws-400">Office Location</p>
                      <p className="font-medium text-ws-800">{employee.location}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-2.5 rounded-lg border border-ws-100">
                    <Calendar className="w-4 h-4 text-ws-400" />
                    <div>
                      <p className="text-[10px] text-ws-400">Hire Date</p>
                      <p className="font-medium text-ws-800">{employee.hireDate}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Core Responsibilities */}
              <div>
                <h4 className="text-xs font-semibold text-ws-500 uppercase tracking-wide mb-3">
                  Core Responsibilities
                </h4>
                <div className="space-y-2">
                  {employee.responsibilities.length === 0 ? (
                    <p className="text-xs text-ws-400 italic">No responsibilities assigned yet.</p>
                  ) : (
                    employee.responsibilities.map((resp, i) => (
                      <div key={i} className="flex items-start gap-2 bg-ws-50 p-2.5 rounded-lg text-xs text-ws-800">
                        <CheckCircle2 className="w-3.5 h-3.5 text-brand-600 mt-0.5 shrink-0" />
                        <span>{resp}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB: TASKS */}
          {activeTab === 'tasks' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-ws-500 uppercase tracking-wide">
                  Assigned Operational Tasks
                </h4>
                <Button
                  variant="ghost"
                  size="sm"
                  leadingIcon={<ExternalLink className="w-3 h-3" />}
                  onClick={() => navigate('/my-tasks')}
                >
                  Go to Tasks
                </Button>
              </div>

              {employee.assignedTaskIds.length === 0 ? (
                <div className="py-12 text-center text-xs text-ws-400 border border-dashed border-ws-200 rounded-xl">
                  No active tasks assigned to this employee.
                </div>
              ) : (
                <div className="space-y-3">
                  {employee.assignedTaskIds.map((taskId) => (
                    <div
                      key={taskId}
                      onClick={() => navigate(`/my-tasks?task=${taskId}`)}
                      className="p-3 bg-white border border-ws-100 hover:border-brand-300 rounded-xl shadow-2xs hover:shadow-xs transition-all cursor-pointer group"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-mono text-[10px] text-ws-400 font-semibold">{taskId}</span>
                        <span className="text-[10px] text-brand-600 font-semibold group-hover:underline flex items-center gap-1">
                          View Task <ArrowRight className="w-3 h-3" />
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-ws-800 group-hover:text-brand-700">
                        Assigned action item linked to operational decision
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: DECISIONS */}
          {activeTab === 'decisions' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-ws-500 uppercase tracking-wide">
                  Linked Business Decisions
                </h4>
                <Button
                  variant="ghost"
                  size="sm"
                  leadingIcon={<ExternalLink className="w-3 h-3" />}
                  onClick={() => navigate('/decisions')}
                >
                  View Decisions
                </Button>
              </div>

              {employee.relatedDecisionIds.length === 0 ? (
                <div className="py-12 text-center text-xs text-ws-400 border border-dashed border-ws-200 rounded-xl">
                  No decision records directly involve this stakeholder.
                </div>
              ) : (
                <div className="space-y-3">
                  {employee.relatedDecisionIds.map((decId) => (
                    <div
                      key={decId}
                      onClick={() => navigate(`/decisions?decision=${decId}`)}
                      className="p-3.5 bg-brand-50/50 border border-brand-100 hover:border-brand-300 rounded-xl transition-all cursor-pointer group"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-mono text-xs font-bold text-brand-700">{decId}</span>
                        <span className="text-xs text-brand-600 group-hover:underline flex items-center gap-1 font-medium">
                          Open Decision <ExternalLink className="w-3 h-3" />
                        </span>
                      </div>
                      <p className="text-xs text-brand-900 font-medium">
                        Organizational governance & impact scenario
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: ACTIVITY */}
          {activeTab === 'activity' && (
            <div className="space-y-4">
              <h4 className="text-xs font-semibold text-ws-500 uppercase tracking-wide">
                Timeline & Event Log
              </h4>
              <div className="space-y-3 border-l-2 border-ws-200 ml-2 pl-4 text-xs">
                <div className="relative">
                  <div className="absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full bg-brand-600 ring-4 ring-white" />
                  <p className="font-semibold text-ws-800">Clearance verification approved</p>
                  <p className="text-[11px] text-ws-500 mt-0.5">Security role confirmed as {employee.clearance}</p>
                  <p className="text-[10px] text-ws-400 mt-1">2 days ago</p>
                </div>
                <div className="relative pt-2">
                  <div className="absolute -left-[21px] top-3 w-2.5 h-2.5 rounded-full bg-green-500 ring-4 ring-white" />
                  <p className="font-semibold text-ws-800">Team assignment mapped</p>
                  <p className="text-[11px] text-ws-500 mt-0.5">Assigned to {employee.team} ({employee.department})</p>
                  <p className="text-[10px] text-ws-400 mt-1">1 week ago</p>
                </div>
                <div className="relative pt-2">
                  <div className="absolute -left-[21px] top-3 w-2.5 h-2.5 rounded-full bg-purple-500 ring-4 ring-white" />
                  <p className="font-semibold text-ws-800">Onboarding checklist completed</p>
                  <p className="text-[11px] text-ws-500 mt-0.5">Hire record verified from {employee.hireDate}</p>
                  <p className="text-[10px] text-ws-400 mt-1">Hire date</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-ws-100 px-6 py-3.5 bg-ws-50 flex items-center justify-between">
          <p className="text-xs text-ws-400">
            ID: <span className="font-mono">{employee.id}</span>
          </p>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </>
  )
}
