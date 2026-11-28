import React, { useState } from 'react'
import { Key, Users, Copy, Edit, Trash2 } from 'lucide-react'
import { ConfirmDialog } from '@/components/ui'
import type { RoleRecord, UserAccessRecord } from '../data'

interface Props {
  roles: RoleRecord[]
  users: UserAccessRecord[]
  selectedRoleId: string
  onSelectRole: (roleId: string) => void
  onEditRole: (role: RoleRecord) => void
  onDuplicateRole: (role: RoleRecord) => void
  onDeleteRole: (roleId: string) => void
}

export const RolesManager: React.FC<Props> = ({
  roles,
  users,
  selectedRoleId,
  onSelectRole,
  onEditRole,
  onDuplicateRole,
  onDeleteRole,
}) => {
  const [roleToDelete, setRoleToDelete] = useState<RoleRecord | null>(null)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-ws-900">Organizational Role Profiles</h3>
          <p className="text-xs text-ws-500 mt-0.5">
            Select a role to inspect and configure its granular permission grants.
          </p>
        </div>
      </div>

      {/* Grid of Role Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {roles.map((role) => {
          const isSelected = role.id === selectedRoleId
          const userCount = users.filter((u) => u.roleId === role.id).length

          return (
            <div
              key={role.id}
              onClick={() => onSelectRole(role.id)}
              className={`p-4 rounded-xl border text-left cursor-pointer transition-all flex flex-col justify-between ${
                isSelected
                  ? 'border-brand-500 bg-brand-50/20 ring-2 ring-brand-500/20 shadow-xs'
                  : 'border-ws-150 bg-white hover:border-brand-300 hover:shadow-xs'
              }`}
            >
              <div>
                {/* Header row */}
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex items-center gap-1.5">
                    <Key className={`w-4 h-4 ${isSelected ? 'text-brand-600' : 'text-ws-400'}`} />
                    <h4 className="font-bold text-xs text-ws-900">{role.name}</h4>
                  </div>
                  {role.isSystem ? (
                    <span className="text-[9px] font-semibold bg-ws-100 text-ws-600 px-1.5 py-0.2 rounded border border-ws-200">
                      System
                    </span>
                  ) : (
                    <span className="text-[9px] font-semibold bg-purple-50 text-purple-700 px-1.5 py-0.2 rounded border border-purple-200">
                      Custom
                    </span>
                  )}
                </div>

                <p className="text-xs text-ws-600 line-clamp-2 leading-relaxed">
                  {role.description}
                </p>

                {/* Scope & Users Badge */}
                <div className="mt-3 flex items-center justify-between text-[11px] text-ws-500">
                  <span className="font-medium text-ws-700 bg-ws-50 px-2 py-0.5 rounded border border-ws-100">
                    {role.accessLevel}
                  </span>
                  <span className="flex items-center gap-1 font-semibold text-ws-600">
                    <Users className="w-3 h-3 text-ws-400" />
                    {userCount} {userCount === 1 ? 'user' : 'users'}
                  </span>
                </div>
              </div>

              {/* Footer action bar */}
              <div
                className="mt-3 pt-2.5 border-t border-ws-100 flex items-center justify-between"
                onClick={(e) => e.stopPropagation()}
              >
                <span className="text-[10px] text-ws-400 font-mono">
                  {role.permissions.length} permissions
                </span>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => onDuplicateRole(role)}
                    title="Duplicate Role"
                    className="p-1 text-ws-400 hover:text-brand-600 rounded transition-colors"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onEditRole(role)}
                    title="Edit Role"
                    className="p-1 text-ws-400 hover:text-ws-700 rounded transition-colors"
                  >
                    <Edit className="w-3.5 h-3.5" />
                  </button>
                  {!role.isSystem && (
                    <button
                      onClick={() => setRoleToDelete(role)}
                      title="Delete Custom Role"
                      className="p-1 text-ws-400 hover:text-red-600 rounded transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Confirmation Dialog for Delete */}
      <ConfirmDialog
        open={Boolean(roleToDelete)}
        title={`Delete Role: ${roleToDelete?.name}`}
        message={`Are you sure you want to permanently delete the custom role "${roleToDelete?.name}"? Users currently assigned to this role will need to be reassigned.`}
        confirmLabel="Delete Role"
        danger
        onConfirm={() => {
          if (roleToDelete) onDeleteRole(roleToDelete.id)
          setRoleToDelete(null)
        }}
        onClose={() => setRoleToDelete(null)}
      />
    </div>
  )
}
