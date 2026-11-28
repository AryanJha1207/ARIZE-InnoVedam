import React, { useState, useEffect } from 'react'
import { Modal, Button, Input } from '@/components/ui'
import type { AccessPolicyRecord, ConfidentialityLevel, RoleRecord } from '../data'

interface Props {
  open: boolean
  onClose: () => void
  onSave: (policy: AccessPolicyRecord) => void
  initialPolicy?: AccessPolicyRecord | null
  existingPolicies: AccessPolicyRecord[]
  availableRoles: RoleRecord[]
}

export const PolicyModal: React.FC<Props> = ({
  open,
  onClose,
  onSave,
  initialPolicy,
  existingPolicies,
  availableRoles,
}) => {
  const isEditing = Boolean(initialPolicy)

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [confidentialityLevel, setConfidentialityLevel] = useState<ConfidentialityLevel>('Confidential')
  const [resourceType, setResourceType] = useState<AccessPolicyRecord['resourceType']>('Decisions')
  const [selectedRoles, setSelectedRoles] = useState<string[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (initialPolicy) {
      setName(initialPolicy.name)
      setDescription(initialPolicy.description)
      setConfidentialityLevel(initialPolicy.confidentialityLevel)
      setResourceType(initialPolicy.resourceType)
      setSelectedRoles(initialPolicy.applicableRoles)
    } else {
      setName('')
      setDescription('')
      setConfidentialityLevel('Confidential')
      setResourceType('Decisions')
      setSelectedRoles(['Administrator', 'Executive'])
    }
    setErrors({})
  }, [initialPolicy, open])

  const toggleRole = (roleName: string) => {
    setSelectedRoles((prev) =>
      prev.includes(roleName) ? prev.filter((r) => r !== roleName) : [...prev, roleName]
    )
  }

  const validate = () => {
    const errs: Record<string, string> = {}
    if (!name.trim()) errs.name = 'Policy name is required'
    if (!description.trim()) errs.description = 'Description is required'
    if (selectedRoles.length === 0) errs.roles = 'Select at least one applicable role'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    const polRecord: AccessPolicyRecord = {
      id: initialPolicy?.id || `POL-${String(existingPolicies.length + 1).padStart(3, '0')}`,
      name: name.trim(),
      description: description.trim(),
      confidentialityLevel,
      resourceType,
      applicableRoles: selectedRoles,
      status: initialPolicy?.status || 'active',
      lastUpdated: new Date().toISOString().slice(0, 10),
    }

    onSave(polRecord)
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? `Edit Policy (${initialPolicy?.id})` : 'Create Confidentiality Policy'}
      size="md"
      footer={
        <div className="flex items-center justify-end gap-2 w-full">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" onClick={handleSubmit}>
            {isEditing ? 'Save Policy' : 'Create Policy'}
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4 py-1">
        <div>
          <label className="block text-xs font-semibold text-ws-700 mb-1">
            Policy Name <span className="text-red-500">*</span>
          </label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. M&A Strategic Redaction Policy"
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
            placeholder="Specify disclosure constraints and redaction instructions…"
            rows={2}
            className="w-full p-2.5 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 resize-none"
          />
          {errors.description && <p className="text-xs text-red-600 mt-0.5">{errors.description}</p>}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-ws-700 mb-1">
              Confidentiality Classification
            </label>
            <select
              value={confidentialityLevel}
              onChange={(e) => setConfidentialityLevel(e.target.value as ConfidentialityLevel)}
              className="w-full h-9 px-3 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
            >
              <option value="Public">Public</option>
              <option value="Internal">Internal</option>
              <option value="Confidential">Confidential</option>
              <option value="Highly Confidential">Highly Confidential</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ws-700 mb-1">
              Resource Scope
            </label>
            <select
              value={resourceType}
              onChange={(e) => setResourceType(e.target.value as AccessPolicyRecord['resourceType'])}
              className="w-full h-9 px-3 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
            >
              <option value="Decisions">Decisions</option>
              <option value="Impact Graph">Impact Graph</option>
              <option value="Work Items">Work Items</option>
              <option value="Financial Metrics">Financial Metrics</option>
              <option value="Audit Logs">Audit Logs</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-ws-700 mb-1.5">
            Applicable Authorized Roles <span className="text-red-500">*</span>
          </label>
          <div className="grid grid-cols-2 gap-2 border border-ws-200 rounded-lg p-2.5 bg-ws-50/50">
            {availableRoles.map((role) => (
              <label key={role.id} className="flex items-center gap-2 text-xs text-ws-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedRoles.includes(role.name)}
                  onChange={() => toggleRole(role.name)}
                  className="rounded text-brand-600 focus:ring-brand-500"
                />
                <span>{role.name}</span>
              </label>
            ))}
          </div>
          {errors.roles && <p className="text-xs text-red-600 mt-1">{errors.roles}</p>}
        </div>
      </form>
    </Modal>
  )
}
