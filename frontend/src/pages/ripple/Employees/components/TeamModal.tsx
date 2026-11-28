import React, { useState, useEffect } from 'react'
import { Modal, Button, Input } from '@/components/ui'
import type { TeamRecord, EmployeeRecord, TeamStatus } from '../data'
import { DEPARTMENTS } from '../data'
import { generateNextTeamId } from '../utils'

interface Props {
  open: boolean
  onClose: () => void
  onSave: (team: TeamRecord) => void
  initialTeam?: TeamRecord | null
  existingTeams: TeamRecord[]
  availableEmployees: EmployeeRecord[]
}

export const TeamModal: React.FC<Props> = ({
  open,
  onClose,
  onSave,
  initialTeam,
  existingTeams,
  availableEmployees,
}) => {
  const isEditing = Boolean(initialTeam)

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [department, setDepartment] = useState<string>(DEPARTMENTS[1])
  const [leaderId, setLeaderId] = useState<string>('')
  const [status, setStatus] = useState<TeamStatus>('active')
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (initialTeam) {
      setName(initialTeam.name)
      setDescription(initialTeam.description)
      setDepartment(initialTeam.department)
      setLeaderId(initialTeam.leaderId)
      setStatus(initialTeam.status)
    } else {
      setName('')
      setDescription('')
      setDepartment(DEPARTMENTS[1])
      setLeaderId(availableEmployees[0]?.id || '')
      setStatus('active')
    }
    setErrors({})
  }, [initialTeam, open, availableEmployees])

  const validate = () => {
    const errs: Record<string, string> = {}
    if (!name.trim()) errs.name = 'Team name is required'
    if (!description.trim()) errs.description = 'Description is required'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    const leader = availableEmployees.find((e) => e.id === leaderId)

    const teamRecord: TeamRecord = {
      id: initialTeam?.id || generateNextTeamId(existingTeams, department),
      name: name.trim(),
      department,
      description: description.trim(),
      leaderId: leader ? leader.id : '',
      leaderName: leader ? leader.name : 'Unassigned',
      leaderRole: leader ? leader.jobTitle : 'Team Leader',
      memberCount: initialTeam?.memberCount || 1,
      status,
      responsibilities: initialTeam?.responsibilities || ['Departmental deliverables', 'Cross-team operational alignment'],
      relatedWorkItems: initialTeam?.relatedWorkItems || [],
      relatedDecisionIds: initialTeam?.relatedDecisionIds || [],
      assignedTaskIds: initialTeam?.assignedTaskIds || [],
      impactSummary: initialTeam?.impactSummary || {
        activeDecisions: 0,
        affectedWorkItems: 0,
        criticalImpacts: 0,
      },
    }

    onSave(teamRecord)
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? `Edit Team (${initialTeam?.id})` : 'Create New Team'}
      size="md"
      footer={
        <div className="flex items-center justify-end gap-2 w-full">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" onClick={handleSubmit}>
            {isEditing ? 'Save Changes' : 'Create Team'}
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4 py-1">
        <div>
          <label className="block text-xs font-semibold text-ws-700 mb-1">
            Team Name <span className="text-red-500">*</span>
          </label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Data Platform Architecture"
            error={errors.name}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-ws-700 mb-1">
            Description <span className="text-red-500">*</span>
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Summarize the core operational mission of this team…"
            rows={3}
            className="w-full p-2.5 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 resize-none"
          />
          {errors.description && <p className="text-xs text-red-600 mt-1">{errors.description}</p>}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-ws-700 mb-1">Department</label>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
            >
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ws-700 mb-1">Team Leader</label>
            <select
              value={leaderId}
              onChange={(e) => setLeaderId(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
            >
              {availableEmployees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name} ({emp.jobTitle})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-ws-700 mb-1">Team Status</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as TeamStatus)}
            className="w-full h-9 px-3 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
          >
            <option value="active">Active</option>
            <option value="reorganizing">Reorganizing</option>
            <option value="draft">Draft</option>
          </select>
        </div>
      </form>
    </Modal>
  )
}
