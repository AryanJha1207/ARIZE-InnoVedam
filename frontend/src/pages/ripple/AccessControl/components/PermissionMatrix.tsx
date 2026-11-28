import React from 'react'
import { Check, X, Lock } from 'lucide-react'
import type { RoleRecord, PermissionCategory } from '../data'
import { PERMISSION_DEFINITIONS } from '../data'

interface Props {
  role: RoleRecord
  onTogglePermission: (permissionKey: string) => void
}

const CATEGORIES: PermissionCategory[] = [
  'Decisions',
  'Impact Explorer',
  'Notifications and Tasks',
  'Employees and Teams',
  'Administration',
]

export const PermissionMatrix: React.FC<Props> = ({ role, onTogglePermission }) => {
  return (
    <div className="bg-white rounded-xl border border-ws-100 overflow-hidden shadow-xs space-y-px">
      {/* Header bar */}
      <div className="p-4 bg-ws-50 border-b border-ws-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-ws-900">
              Permission Matrix: <span className="text-brand-700 font-bold">{role.name}</span>
            </h3>
            {role.isSystem && (
              <span className="flex items-center gap-1 text-[10px] text-ws-500 bg-white border border-ws-200 px-1.5 py-0.5 rounded font-medium">
                <Lock className="w-3 h-3 text-ws-400" /> Built-in Template
              </span>
            )}
          </div>
          <p className="text-xs text-ws-500 mt-0.5">
            {role.permissions.length} of 21 active permissions granted. Toggle any capability to customize this role profile.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 text-green-700 bg-green-50 px-2.5 py-1 rounded-md font-semibold text-[11px] border border-green-200">
            <Check className="w-3.5 h-3.5" /> Granted ({role.permissions.length})
          </span>
          <span className="inline-flex items-center gap-1.5 text-ws-600 bg-ws-100 px-2.5 py-1 rounded-md font-medium text-[11px] border border-ws-200">
            <X className="w-3.5 h-3.5 text-ws-400" /> Denied ({PERMISSION_DEFINITIONS.length - role.permissions.length})
          </span>
        </div>
      </div>

      {/* Permissions Breakdown by Category */}
      <div className="divide-y divide-ws-100">
        {CATEGORIES.map((category) => {
          const perms = PERMISSION_DEFINITIONS.filter((p) => p.category === category)

          return (
            <div key={category} className="p-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-ws-500 mb-3">
                {category}
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {perms.map((perm) => {
                  const isGranted = role.permissions.includes(perm.key)

                  return (
                    <div
                      key={perm.key}
                      onClick={() => onTogglePermission(perm.key)}
                      className={`p-3 rounded-lg border text-left cursor-pointer transition-all flex items-start justify-between gap-3 ${
                        isGranted
                          ? 'bg-brand-50/30 border-brand-200 hover:border-brand-400'
                          : 'bg-ws-50/40 border-ws-100 hover:bg-ws-50 hover:border-ws-200 opacity-75'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <p className={`text-xs font-bold ${isGranted ? 'text-ws-900' : 'text-ws-600'}`}>
                            {perm.label}
                          </p>
                          <span className="font-mono text-[9px] text-ws-400">
                            {perm.key}
                          </span>
                        </div>
                        <p className="text-[11px] text-ws-500 mt-0.5 leading-snug">
                          {perm.description}
                        </p>
                      </div>

                      {/* Custom toggle pill */}
                      <button
                        type="button"
                        aria-pressed={isGranted}
                        className={`w-9 h-5 rounded-full transition-colors relative shrink-0 ${
                          isGranted ? 'bg-brand-600' : 'bg-ws-300'
                        }`}
                      >
                        <span
                          className={`w-3.5 h-3.5 rounded-full bg-white absolute top-0.75 transition-transform ${
                            isGranted ? 'right-1' : 'left-1'
                          }`}
                        />
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
