import React, { useState, useEffect } from 'react'
import { Modal, Button, Input } from '@/components/ui'
import type { EmployeeRecord, EmployeeRole, EmploymentStatus, ClearanceLevel, TeamRecord } from '../data'
import { DEPARTMENTS } from '../data'
import { generateNextEmployeeId } from '../utils'

interface Props {
  open: boolean
  onClose: () => void
  onSave: (employee: EmployeeRecord) => void
  initialEmployee?: EmployeeRecord | null
  existingEmployees: EmployeeRecord[]
  availableTeams: TeamRecord[]
}

export const EmployeeModal: React.FC<Props> = ({
  open,
  onClose,
  onSave,
  initialEmployee,
  existingEmployees,
  availableTeams,
}) => {
  const isEditing = Boolean(initialEmployee)

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [location, setLocation] = useState('')
  const [jobTitle, setJobTitle] = useState('')
  const [department, setDepartment] = useState<string>(DEPARTMENTS[1])
  const [teamId, setTeamId] = useState<string>('')
  const [managerId, setManagerId] = useState<string>('')
  const [role, setRole] = useState<EmployeeRole>('Specialist')
  const [status, setStatus] = useState<EmploymentStatus>('active')
  const [clearance, setClearance] = useState<ClearanceLevel>('Internal')
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (initialEmployee) {
      setName(initialEmployee.name)
      setEmail(initialEmployee.email)
      setPhone(initialEmployee.phone || '')
      setLocation(initialEmployee.location || '')
      setJobTitle(initialEmployee.jobTitle)
      setDepartment(initialEmployee.department)
      setTeamId(initialEmployee.teamId)
      setManagerId(initialEmployee.managerId || '')
      setRole(initialEmployee.role)
      setStatus(initialEmployee.status)
      setClearance(initialEmployee.clearance)
    } else {
      setName('')
      setEmail('')
      setPhone('+1 (555) 000-0000')
      setLocation('San Francisco, CA')
      setJobTitle('')
      setDepartment(DEPARTMENTS[1])
      setTeamId(availableTeams[1]?.id || '')
      setManagerId(existingEmployees[0]?.id || '')
      setRole('Specialist')
      setStatus('active')
      setClearance('Internal')
    }
    setErrors({})
  }, [initialEmployee, open, availableTeams, existingEmployees])

  const validate = () => {
    const errs: Record<string, string> = {}
    if (!name.trim()) errs.name = 'Full name is required'
    if (!email.trim()) errs.email = 'Email address is required'
    else if (!/^\S+@\S+\.\S+$/.test(email)) errs.email = 'Invalid email address'
    if (!jobTitle.trim()) errs.jobTitle = 'Job title is required'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    const selectedTeam = availableTeams.find((t) => t.id === teamId)
    const selectedManager = existingEmployees.find((e) => e.id === managerId)

    const empRecord: EmployeeRecord = {
      id: initialEmployee?.id || generateNextEmployeeId(existingEmployees),
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim() || '+1 (555) 000-0000',
      location: location.trim() || 'San Francisco, CA',
      jobTitle: jobTitle.trim(),
      department,
      team: selectedTeam ? selectedTeam.name : 'Unassigned',
      teamId: selectedTeam ? selectedTeam.id : 'TM-UNASSIGNED',
      managerId: selectedManager ? selectedManager.id : null,
      managerName: selectedManager ? selectedManager.name : null,
      role,
      status,
      clearance,
      hireDate: initialEmployee?.hireDate || new Date().toISOString().slice(0, 10),
      directReportsCount: initialEmployee?.directReportsCount || 0,
      responsibilities: initialEmployee?.responsibilities || ['General Departmental Contributions'],
      assignedTaskIds: initialEmployee?.assignedTaskIds || [],
      relatedDecisionIds: initialEmployee?.relatedDecisionIds || [],
      pendingAcknowledgementsCount: initialEmployee?.pendingAcknowledgementsCount || 0,
    }

    onSave(empRecord)
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? `Edit Employee (${initialEmployee?.id})` : 'Add New Employee'}
      size="lg"
      footer={
        <div className="flex items-center justify-end gap-2 w-full">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" onClick={handleSubmit}>
            {isEditing ? 'Save Changes' : 'Create Employee'}
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4 py-1">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-ws-700 mb-1">
              Full Name <span className="text-red-500">*</span>
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Rachel Adams"
              error={errors.name}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ws-700 mb-1">
              Work Email <span className="text-red-500">*</span>
            </label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. rachel.adams@ripple.enterprise"
              error={errors.email}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-ws-700 mb-1">
              Job Title <span className="text-red-500">*</span>
            </label>
            <Input
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="e.g. Senior Systems Analyst"
              error={errors.jobTitle}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ws-700 mb-1">Location</label>
            <Input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. San Francisco, CA"
            />
          </div>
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
            <label className="block text-xs font-semibold text-ws-700 mb-1">Team</label>
            <select
              value={teamId}
              onChange={(e) => setTeamId(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
            >
              <option value="TM-UNASSIGNED">Unassigned (Pending Allocation)</option>
              {availableTeams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name} ({team.department})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-ws-700 mb-1">Manager / Reports To</label>
            <select
              value={managerId}
              onChange={(e) => setManagerId(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
            >
              <option value="">None (Top-Level Executive)</option>
              {existingEmployees
                .filter((e) => e.id !== initialEmployee?.id)
                .map((mgr) => (
                  <option key={mgr.id} value={mgr.id}>
                    {mgr.name} ({mgr.jobTitle})
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ws-700 mb-1">Role Hierarchy</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as EmployeeRole)}
              className="w-full h-9 px-3 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
            >
              <option value="Executive">Executive</option>
              <option value="Manager">Manager</option>
              <option value="Lead">Lead</option>
              <option value="Specialist">Specialist</option>
              <option value="Associate">Associate</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-ws-700 mb-1">Employment Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as EmploymentStatus)}
              className="w-full h-9 px-3 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
            >
              <option value="active">Active</option>
              <option value="on_leave">On Leave</option>
              <option value="pending">Pending</option>
              <option value="offboarded">Offboarded</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ws-700 mb-1">Clearance Level</label>
            <select
              value={clearance}
              onChange={(e) => setClearance(e.target.value as ClearanceLevel)}
              className="w-full h-9 px-3 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
            >
              <option value="Public">Public</option>
              <option value="Internal">Internal</option>
              <option value="Confidential">Confidential</option>
              <option value="Restricted">Restricted</option>
            </select>
          </div>
        </div>
      </form>
    </Modal>
  )
}
