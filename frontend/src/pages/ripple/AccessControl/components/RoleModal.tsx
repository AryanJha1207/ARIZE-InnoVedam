import React, { useState, useEffect } from 'react'
import { Modal, Button, Input } from '@/components/ui'
import type { RoleRecord, AccessLevel } from '../data'
import { PERMISSION_DEFINITIONS, ALL_PERMISSION_KEYS } from '../data'

interface Props {
  open: boolean
  onClose: () => void
  onSave: (role: RoleRecord) => void
  initialRole?: RoleRecord | null
}

export const RoleModal: React.FC<Props> = ({
  open,
  onClose,
  onSave,
  initialRole,
}) => {
  const isEditing = Boolean(initialRole)

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [accessLevel, setAccessLevel] = useState<AccessLevel>('Custom')
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (initialRole) {
      setName(initialRole.name)
      setDescription(initialRole.description)
      setAccessLevel(initialRole.accessLevel)
      setSelectedPermissions(initialRole.permissions)
    } else {
      setName('')
      setDescription('')
      setAccessLevel('Custom')
      setSelectedPermissions(['decisions:view', 'impact:view', 'notif:view', 'tasks:view'])
    }
    setErrors({})
  }, [initialRole, open])

  const togglePermission = (key: string) => {
    setSelectedPermissions((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    )
  }

  const selectAll = () => setSelectedPermissions([...ALL_PERMISSION_KEYS])
  const clearAll = () => setSelectedPermissions([])

  const validate = () => {
    const errs: Record<string, string> = {}
    if (!name.trim()) errs.name = 'Role name is required'
    if (!description.trim()) errs.description = 'Description is required'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    const roleRecord: RoleRecord = {
      id: initialRole?.id || `ROLE-${name.toUpperCase().replace(/\s+/g, '-').slice(0, 14)}`,
      name: name.trim(),
      description: description.trim(),
      isSystem: initialRole?.isSystem || false,
      accessLevel,
      status: 'active',
      permissions: selectedPermissions,
    }

    onSave(roleRecord)
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? `Edit Role: ${initialRole?.name}` : 'Create Custom Role'}
      size="lg"
      footer={
        <div className="flex items-center justify-between w-full">
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={selectAll}
              className="text-brand-600 hover:underline font-semibold"
            >
              Select All
            </button>
            <span className="text-ws-300">·</span>
            <button
              type="button"
              onClick={clearAll}
              className="text-ws-500 hover:text-ws-800"
            >
              Clear
            </button>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={handleSubmit}>
              {isEditing ? 'Save Changes' : 'Create Role'}
            </Button>
          </div>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4 py-1">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-ws-700 mb-1">
              Role Name <span className="text-red-500">*</span>
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Risk Governance Lead"
              error={errors.name}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ws-700 mb-1">
              Access Classification Level
            </label>
            <select
              value={accessLevel}
              onChange={(e) => setAccessLevel(e.target.value as AccessLevel)}
              className="w-full h-9 px-3 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
            >
              <option value="Custom">Custom Scope</option>
              <option value="Management">Management Scope</option>
              <option value="Standard">Standard Contributor</option>
              <option value="Auditor">Auditor Scope</option>
              <option value="Executive Access">Executive Access</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-ws-700 mb-1">
            Description <span className="text-red-500">*</span>
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Summarize the organizational responsibilities granted by this role…"
            rows={2}
            className="w-full p-2.5 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 resize-none"
          />
          {errors.description && <p className="text-xs text-red-600 mt-0.5">{errors.description}</p>}
        </div>

        {/* Permission Selection Checklist */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="block text-xs font-semibold text-ws-700 uppercase tracking-wide">
              Initial Permission Grants ({selectedPermissions.length} selected)
            </label>
          </div>

          <div className="max-h-56 overflow-y-auto border border-ws-200 rounded-lg p-2 space-y-1 bg-ws-50/50">
            {PERMISSION_DEFINITIONS.map((perm) => {
              const isChecked = selectedPermissions.includes(perm.key)
              return (
                <label
                  key={perm.key}
                  className="flex items-start gap-2.5 p-2 rounded-md hover:bg-white cursor-pointer transition-colors"
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => togglePermission(perm.key)}
                    className="mt-0.5 rounded text-brand-600 focus:ring-brand-500"
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-ws-800">{perm.label}</span>
                      <span className="text-[10px] text-ws-400 font-mono">[{perm.category}]</span>
                    </div>
                    <p className="text-[11px] text-ws-500">{perm.description}</p>
                  </div>
                </label>
              )
            })}
          </div>
        </div>
      </form>
    </Modal>
  )
}
