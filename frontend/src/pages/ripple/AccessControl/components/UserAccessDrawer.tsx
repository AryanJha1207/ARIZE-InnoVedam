import React from 'react'
import { X, Check, AlertTriangle } from 'lucide-react'
import { Avatar, Button } from '@/components/ui'
import type { UserAccessRecord, RoleRecord, AccessPolicyRecord } from '../data'
import { PERMISSION_DEFINITIONS } from '../data'

interface Props {
  user: UserAccessRecord | null
  roles: RoleRecord[]
  policies: AccessPolicyRecord[]
  onClose: () => void
  onChangeRole: (employeeId: string, roleId: string) => void
  onToggleStatus: (employeeId: string) => void
}

export const UserAccessDrawer: React.FC<Props> = ({
  user,
  roles,
  policies,
  onClose,
  onChangeRole,
  onToggleStatus,
}) => {
  if (!user) return null

  const userRole = roles.find((r) => r.id === user.roleId)
  const isSuspended = user.accountStatus === 'suspended'

  const applicablePolicies = policies.filter(
    (p) => p.status === 'active' && p.applicableRoles.includes(user.roleName)
  )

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
            <div className="flex items-center gap-3">
              <Avatar name={user.name} size="xl" />
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h2 className="text-base font-bold text-ws-900">{user.name}</h2>
                  <span className="font-mono text-xs text-ws-400 bg-white px-1.5 py-0.5 rounded border border-ws-200">
                    {user.employeeId}
                  </span>
                </div>
                <p className="text-xs text-ws-600">{user.email}</p>
                <div className="flex items-center gap-2 mt-1.5 text-[10px]">
                  <span className="font-semibold bg-brand-50 text-brand-700 px-2 py-0.5 rounded border border-brand-200">
                    {user.roleName}
                  </span>
                  <span className="font-semibold bg-ws-100 text-ws-700 px-2 py-0.5 rounded">
                    {user.clearance} Clearance
                  </span>
                  {isSuspended ? (
                    <span className="font-bold bg-red-100 text-red-800 px-2 py-0.5 rounded">
                      Suspended
                    </span>
                  ) : (
                    <span className="font-bold bg-green-100 text-green-800 px-2 py-0.5 rounded">
                      Active
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 text-ws-400 hover:text-ws-700 rounded-lg hover:bg-ws-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Quick Role & Status Controls */}
          <div className="p-4 bg-ws-50 rounded-xl border border-ws-100 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-ws-500">
              Account Governance Actions
            </h4>
            <div className="flex items-center justify-between gap-3 text-xs">
              <div className="flex-1">
                <label className="block text-[11px] font-semibold text-ws-600 mb-1">
                  Change Role Assignment
                </label>
                <select
                  value={user.roleId}
                  onChange={(e) => onChangeRole(user.employeeId, e.target.value)}
                  className="w-full h-8 px-2.5 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-800 focus:outline-none focus:ring-1 focus:ring-brand-500"
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.accessLevel})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-ws-600 mb-1">
                  Account State
                </label>
                <button
                  onClick={() => onToggleStatus(user.employeeId)}
                  className={`h-8 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                    isSuspended
                      ? 'bg-green-600 text-white border-green-600 hover:bg-green-700'
                      : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                  }`}
                >
                  {isSuspended ? 'Reactivate Account' : 'Suspend Account'}
                </button>
              </div>
            </div>
          </div>

          {/* Applicable Confidentiality Policies */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-ws-500 mb-2">
              Applicable Confidentiality Policies ({applicablePolicies.length})
            </h4>
            <div className="space-y-2">
              {applicablePolicies.map((pol) => (
                <div key={pol.id} className="p-3 rounded-lg border border-ws-100 bg-ws-50/50 text-xs">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-ws-900">{pol.name}</span>
                    <span className="text-[10px] font-mono text-ws-400">{pol.confidentialityLevel}</span>
                  </div>
                  <p className="text-[11px] text-ws-500">{pol.description}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Effective Permissions Breakdown */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-ws-500 mb-2">
              Effective Permissions Granted ({userRole?.permissions.length || 0})
            </h4>

            {isSuspended ? (
              <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
                <span>Account is suspended. All effective permissions are temporarily revoked.</span>
              </div>
            ) : (
              <div className="border border-ws-100 rounded-xl divide-y divide-ws-100 text-xs">
                {PERMISSION_DEFINITIONS.map((perm) => {
                  const isGranted = userRole?.permissions.includes(perm.key)

                  return (
                    <div
                      key={perm.key}
                      className={`px-3 py-2 flex items-center justify-between ${
                        isGranted ? 'bg-white' : 'bg-ws-50/40 opacity-50'
                      }`}
                    >
                      <div>
                        <span className="font-semibold text-ws-800">{perm.label}</span>
                        <span className="text-[10px] text-ws-400 font-mono ml-2">[{perm.category}]</span>
                      </div>
                      {isGranted ? (
                        <span className="text-green-600 font-bold text-[11px] flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" /> Granted
                        </span>
                      ) : (
                        <span className="text-ws-400 text-[11px]">Denied</span>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-ws-100 px-6 py-3.5 bg-ws-50 flex items-center justify-between">
          <p className="text-xs text-ws-400 font-mono">User ID: {user.employeeId}</p>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </>
  )
}
