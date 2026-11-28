import React, { useState } from 'react'
import {
  X, Users, CheckCircle2,
  Edit, Plus, Trash2, ExternalLink, ArrowRight
} from 'lucide-react'
import { Avatar, Button, Modal } from '@/components/ui'
import { useNavigate } from 'react-router'
import type { TeamRecord, EmployeeRecord } from '../data'
import { TEAM_STATUS_CONFIG } from '../utils'

interface Props {
  team: TeamRecord | null
  allEmployees: EmployeeRecord[]
  onClose: () => void
  onEditTeam: (team: TeamRecord) => void
  onAssignMember: (teamId: string, employeeId: string) => void
  onRemoveMember: (employeeId: string) => void
  onChangeLeader: (teamId: string, leaderId: string) => void
  onSelectEmployee: (employee: EmployeeRecord) => void
}

type TabType = 'members' | 'responsibilities' | 'impacts'

export const TeamDetailDrawer: React.FC<Props> = ({
  team,
  allEmployees,
  onClose,
  onEditTeam,
  onAssignMember,
  onRemoveMember,
  onChangeLeader,
  onSelectEmployee,
}) => {
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<TabType>('members')
  const [showAddMemberModal, setShowAddMemberModal] = useState(false)
  const [selectedMemberToAdd, setSelectedMemberToAdd] = useState('')
  const [showChangeLeaderModal, setShowChangeLeaderModal] = useState(false)
  const [selectedNewLeader, setSelectedNewLeader] = useState('')

  if (!team) return null

  const sc = TEAM_STATUS_CONFIG[team.status]
  const currentMembers = allEmployees.filter((e) => e.teamId === team.id || e.team === team.name)
  const availableToAdd = allEmployees.filter(
    (e) => e.teamId !== team.id && e.team !== team.name
  )

  const handleAddMember = () => {
    if (!selectedMemberToAdd) return
    onAssignMember(team.id, selectedMemberToAdd)
    setShowAddMemberModal(false)
    setSelectedMemberToAdd('')
  }

  const handleChangeLeader = () => {
    if (!selectedNewLeader) return
    onChangeLeader(team.id, selectedNewLeader)
    setShowChangeLeaderModal(false)
    setSelectedNewLeader('')
  }

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/30 backdrop-blur-xs z-40"
        onClick={onClose}
      />

      {/* Drawer */}
      <div className="fixed right-0 top-0 h-full w-full max-w-xl bg-white shadow-2xl z-50 flex flex-col animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="px-6 pt-6 pb-4 border-b border-ws-100 bg-ws-50/50">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="font-mono text-xs text-ws-400 bg-white px-1.5 py-0.5 rounded border border-ws-200">
                  {team.id}
                </span>
                <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold border ${sc.badgeClass}`}>
                  {sc.label}
                </span>
              </div>
              <h2 className="text-lg font-bold text-ws-900">{team.name}</h2>
              <p className="text-xs font-medium text-ws-600 mt-0.5">{team.department}</p>
            </div>

            <div className="flex items-center gap-1">
              <Button
                variant="secondary"
                size="sm"
                leadingIcon={<Edit className="w-3.5 h-3.5" />}
                onClick={() => onEditTeam(team)}
              >
                Edit Team
              </Button>
              <button
                onClick={onClose}
                className="p-1.5 text-ws-400 hover:text-ws-700 rounded-lg hover:bg-ws-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <p className="text-xs text-ws-600 mt-3 leading-relaxed">
            {team.description}
          </p>

          {/* Subnavigation Tabs */}
          <div className="flex items-center gap-4 mt-5 border-b border-ws-200 text-xs">
            <button
              onClick={() => setActiveTab('members')}
              className={`pb-2.5 font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
                activeTab === 'members'
                  ? 'border-brand-600 text-brand-700 font-semibold'
                  : 'border-transparent text-ws-500 hover:text-ws-800'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Team Members ({currentMembers.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('responsibilities')}
              className={`pb-2.5 font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
                activeTab === 'responsibilities'
                  ? 'border-brand-600 text-brand-700 font-semibold'
                  : 'border-transparent text-ws-500 hover:text-ws-800'
              }`}
            >
              <span>Responsibilities & Items</span>
            </button>
            <button
              onClick={() => setActiveTab('impacts')}
              className={`pb-2.5 font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
                activeTab === 'impacts'
                  ? 'border-brand-600 text-brand-700 font-semibold'
                  : 'border-transparent text-ws-500 hover:text-ws-800'
              }`}
            >
              <span>Impacts & Decisions</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-brand-50 text-brand-700 font-semibold">
                {team.impactSummary.activeDecisions}
              </span>
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* TAB: MEMBERS */}
          {activeTab === 'members' && (
            <div className="space-y-4">
              {/* Leader Callout */}
              <div className="p-3.5 rounded-xl border border-purple-200 bg-purple-50/50 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Avatar name={team.leaderName} size="md" />
                  <div>
                    <span className="text-[10px] font-semibold text-purple-700 uppercase tracking-wide">
                      Designated Team Leader
                    </span>
                    <p className="text-xs font-bold text-ws-900">{team.leaderName}</p>
                    <p className="text-[11px] text-ws-500">{team.leaderRole}</p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowChangeLeaderModal(true)}
                  className="text-xs"
                >
                  Change Leader
                </Button>
              </div>

              {/* Members List Header */}
              <div className="flex items-center justify-between pt-2">
                <h4 className="text-xs font-semibold text-ws-500 uppercase tracking-wide">
                  Roster ({currentMembers.length})
                </h4>
                <Button
                  variant="secondary"
                  size="sm"
                  leadingIcon={<Plus className="w-3.5 h-3.5" />}
                  onClick={() => setShowAddMemberModal(true)}
                >
                  Assign Member
                </Button>
              </div>

              {/* Members List */}
              <div className="space-y-2">
                {currentMembers.length === 0 ? (
                  <p className="text-xs text-ws-400 py-8 text-center border border-dashed border-ws-200 rounded-xl">
                    No members currently mapped to this team.
                  </p>
                ) : (
                  currentMembers.map((member) => (
                    <div
                      key={member.id}
                      onClick={() => onSelectEmployee(member)}
                      className="p-3 bg-white border border-ws-100 hover:border-brand-200 rounded-xl shadow-2xs hover:shadow-xs transition-all cursor-pointer flex items-center justify-between group"
                    >
                      <div className="flex items-center gap-3">
                        <Avatar name={member.name} size="md" />
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-xs font-bold text-ws-900 group-hover:text-brand-700 transition-colors">
                              {member.name}
                            </p>
                            <span className="font-mono text-[10px] text-ws-400">{member.id}</span>
                            {member.id === team.leaderId && (
                              <span className="text-[9px] bg-purple-50 text-purple-700 font-semibold px-1.5 py-0.2 rounded border border-purple-200">
                                Leader
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-ws-500 mt-0.5">{member.jobTitle}</p>
                        </div>
                      </div>

                      <div
                        className="flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {member.id !== team.leaderId && (
                          <button
                            onClick={() => onRemoveMember(member.id)}
                            title="Remove from Team"
                            className="p-1.5 text-ws-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <ArrowRight className="w-4 h-4 text-ws-300 group-hover:text-brand-600 group-hover:translate-x-0.5 transition-all" />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB: RESPONSIBILITIES */}
          {activeTab === 'responsibilities' && (
            <div className="space-y-5">
              <div>
                <h4 className="text-xs font-semibold text-ws-500 uppercase tracking-wide mb-3">
                  Core Team Responsibilities
                </h4>
                <div className="space-y-2">
                  {team.responsibilities.map((resp, i) => (
                    <div key={i} className="flex items-start gap-2.5 p-2.5 rounded-lg bg-ws-50 text-xs text-ws-800">
                      <CheckCircle2 className="w-4 h-4 text-brand-600 mt-0.5 shrink-0" />
                      <span>{resp}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-ws-500 uppercase tracking-wide mb-3">
                  Related Work Items ({team.relatedWorkItems.length})
                </h4>
                <div className="space-y-2">
                  {team.relatedWorkItems.map((item, i) => (
                    <div key={i} className="p-3 rounded-lg border border-ws-100 flex items-center justify-between text-xs">
                      <span className="font-medium text-ws-800">{item}</span>
                      <span className="text-[10px] font-mono text-ws-400 bg-ws-50 px-2 py-0.5 rounded">Active Deliverable</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB: IMPACTS */}
          {activeTab === 'impacts' && (
            <div className="space-y-5">
              <div>
                <h4 className="text-xs font-semibold text-ws-500 uppercase tracking-wide mb-3">
                  Organizational Impact Metrics
                </h4>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="p-3 bg-brand-50 border border-brand-100 rounded-xl">
                    <p className="text-[10px] text-brand-600 font-semibold uppercase">Active Decisions</p>
                    <p className="text-xl font-bold text-brand-900 mt-1">{team.impactSummary.activeDecisions}</p>
                  </div>
                  <div className="p-3 bg-ws-50 border border-ws-100 rounded-xl">
                    <p className="text-[10px] text-ws-500 font-semibold uppercase">Work Items Affected</p>
                    <p className="text-xl font-bold text-ws-900 mt-1">{team.impactSummary.affectedWorkItems}</p>
                  </div>
                  <div className="p-3 bg-amber-50 border border-amber-100 rounded-xl">
                    <p className="text-[10px] text-amber-600 font-semibold uppercase">Critical Impacts</p>
                    <p className="text-xl font-bold text-amber-900 mt-1">{team.impactSummary.criticalImpacts}</p>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-ws-500 uppercase tracking-wide mb-3">
                  Downstream Decision Scenarios
                </h4>
                <div className="space-y-2">
                  {team.relatedDecisionIds.map((decId) => (
                    <div
                      key={decId}
                      onClick={() => navigate(`/decisions?decision=${decId}`)}
                      className="p-3 rounded-lg border border-ws-100 hover:border-brand-300 hover:bg-brand-50/30 transition-all cursor-pointer flex items-center justify-between text-xs group"
                    >
                      <div>
                        <span className="font-mono text-xs font-bold text-brand-700">{decId}</span>
                        <p className="text-[11px] text-ws-500 mt-0.5">Approved operational change impacting team deliverables</p>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-ws-400 group-hover:text-brand-600" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-ws-100 px-6 py-3.5 bg-ws-50 flex items-center justify-between">
          <p className="text-xs text-ws-400">
            ID: <span className="font-mono">{team.id}</span>
          </p>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>

      {/* Modal: Add Member */}
      <Modal
        open={showAddMemberModal}
        onClose={() => setShowAddMemberModal(false)}
        title={`Assign Member to ${team.name}`}
        size="md"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button variant="secondary" size="sm" onClick={() => setShowAddMemberModal(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={!selectedMemberToAdd}
              onClick={handleAddMember}
            >
              Assign to Team
            </Button>
          </div>
        }
      >
        <div className="py-2 space-y-3">
          <p className="text-xs text-ws-600">
            Select an employee from the organization to assign to this team.
          </p>
          <select
            value={selectedMemberToAdd}
            onChange={(e) => setSelectedMemberToAdd(e.target.value)}
            className="w-full h-9 px-3 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
          >
            <option value="">Select an employee…</option>
            {availableToAdd.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.name} ({emp.jobTitle} · currently in {emp.team})
              </option>
            ))}
          </select>
        </div>
      </Modal>

      {/* Modal: Change Leader */}
      <Modal
        open={showChangeLeaderModal}
        onClose={() => setShowChangeLeaderModal(false)}
        title={`Change Team Leader for ${team.name}`}
        size="md"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button variant="secondary" size="sm" onClick={() => setShowChangeLeaderModal(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={!selectedNewLeader}
              onClick={handleChangeLeader}
            >
              Set as Leader
            </Button>
          </div>
        }
      >
        <div className="py-2 space-y-3">
          <p className="text-xs text-ws-600">
            Select a new team leader from the existing members of this team or from other department staff.
          </p>
          <select
            value={selectedNewLeader}
            onChange={(e) => setSelectedNewLeader(e.target.value)}
            className="w-full h-9 px-3 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
          >
            <option value="">Select employee…</option>
            {allEmployees
              .filter((e) => e.id !== team.leaderId)
              .map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name} ({emp.jobTitle})
                </option>
              ))}
          </select>
        </div>
      </Modal>
    </>
  )
}
