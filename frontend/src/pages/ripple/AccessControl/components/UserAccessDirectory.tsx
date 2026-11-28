import React, { useState, useMemo } from 'react'
import { Search, ChevronDown, Eye, X } from 'lucide-react'
import { Avatar } from '@/components/ui'
import type { UserAccessRecord, RoleRecord } from '../data'

interface Props {
  users: UserAccessRecord[]
  roles: RoleRecord[]
  onSelectUser: (user: UserAccessRecord) => void
  onChangeUserRole: (employeeId: string, newRoleId: string) => void
  onToggleUserStatus: (employeeId: string) => void
}

export const UserAccessDirectory: React.FC<Props> = ({
  users,
  roles,
  onSelectUser,
  onChangeUserRole,
  onToggleUserStatus,
}) => {
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const q = search.toLowerCase()
      const matchSearch =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.employeeId.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.team.toLowerCase().includes(q)

      const matchRole = roleFilter === 'all' || u.roleId === roleFilter
      const matchStatus = statusFilter === 'all' || u.accountStatus === statusFilter

      return matchSearch && matchRole && matchStatus
    })
  }, [users, search, roleFilter, statusFilter])

  const hasFilters = search.trim() !== '' || roleFilter !== 'all' || statusFilter !== 'all'

  const clearFilters = () => {
    setSearch('')
    setRoleFilter('all')
    setStatusFilter('all')
  }

  return (
    <div className="space-y-4">
      {/* Search & Filters Header */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-56">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ws-400 pointer-events-none">
            <Search className="w-4 h-4" />
          </span>
          <input
            type="text"
            placeholder="Search accounts by employee name, ID or team…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-9 pl-9 pr-3 rounded-lg border border-ws-200 bg-white text-xs text-ws-900 placeholder:text-ws-400 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 shadow-2xs transition-colors"
          />
        </div>

        {/* Role Filter */}
        <div className="relative">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="appearance-none h-9 pl-3 pr-8 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-700 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 cursor-pointer shadow-2xs"
          >
            <option value="all">Role: All</option>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2 top-2.5 w-3.5 h-3.5 text-ws-400" />
        </div>

        {/* Status Filter */}
        <div className="relative">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="appearance-none h-9 pl-3 pr-8 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-700 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 cursor-pointer shadow-2xs"
          >
            <option value="all">Status: All</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="pending_review">Pending Review</option>
          </select>
          <ChevronDown className="pointer-events-none absolute right-2 top-2.5 w-3.5 h-3.5 text-ws-400" />
        </div>

        {hasFilters && (
          <button
            onClick={clearFilters}
            className="flex items-center gap-1 text-xs text-ws-500 hover:text-red-600 transition-colors font-medium ml-1"
          >
            <X className="w-3.5 h-3.5" /> Clear
          </button>
        )}
      </div>

      {/* User Directory Table */}
      <div className="bg-white rounded-xl border border-ws-100 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-ws-50 border-b border-ws-100 text-[11px] font-semibold text-ws-500 uppercase tracking-wider">
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">Team & Department</th>
                <th className="py-3 px-4">Assigned Role</th>
                <th className="py-3 px-4">Clearance</th>
                <th className="py-3 px-4">Access Status</th>
                <th className="py-3 px-4">Last Activity</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ws-100 text-xs">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-ws-400">
                    No users found matching current filters.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => {
                  const isSuspended = user.accountStatus === 'suspended'
                  const isPending = user.accountStatus === 'pending_review'

                  return (
                    <tr
                      key={user.employeeId}
                      onClick={() => onSelectUser(user)}
                      className={`hover:bg-ws-50 transition-colors cursor-pointer group ${
                        isSuspended ? 'bg-red-50/20 opacity-80' : ''
                      }`}
                    >
                      {/* Name & ID */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <Avatar name={user.name} size="md" />
                          <div>
                            <p className="font-semibold text-ws-900 group-hover:text-brand-700 transition-colors">
                              {user.name}
                            </p>
                            <p className="font-mono text-[10px] text-ws-400">{user.employeeId} · {user.email}</p>
                          </div>
                        </div>
                      </td>

                      {/* Team & Department */}
                      <td className="py-3 px-4">
                        <p className="font-medium text-ws-800">{user.team}</p>
                        <p className="text-[10px] text-ws-400">{user.department}</p>
                      </td>

                      {/* Assigned Role Dropdown */}
                      <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                        <select
                          value={user.roleId}
                          onChange={(e) => onChangeUserRole(user.employeeId, e.target.value)}
                          className="h-7 px-2 rounded-md border border-ws-200 bg-white text-[11px] font-semibold text-brand-700 focus:outline-none focus:ring-1 focus:ring-brand-500 cursor-pointer shadow-2xs"
                        >
                          {roles.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Clearance */}
                      <td className="py-3 px-4">
                        <span className="font-semibold text-[10px] px-2 py-0.5 rounded bg-ws-100 text-ws-700">
                          {user.clearance}
                        </span>
                      </td>

                      {/* Access Status */}
                      <td className="py-3 px-4">
                        {isSuspended ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full">
                            <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                            Suspended
                          </span>
                        ) : isPending ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                            Pending Review
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded-full">
                            <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                            Active
                          </span>
                        )}
                      </td>

                      {/* Last Activity */}
                      <td className="py-3 px-4 text-ws-500 text-[11px]">
                        {user.lastActivity}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div
                          className="inline-flex items-center gap-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            onClick={() => onToggleUserStatus(user.employeeId)}
                            className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors ${
                              isSuspended
                                ? 'bg-green-50 text-green-700 border-green-200 hover:bg-green-100'
                                : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                            }`}
                          >
                            {isSuspended ? 'Reactivate' : 'Suspend'}
                          </button>
                          <button
                            onClick={() => onSelectUser(user)}
                            title="Inspect Access Details"
                            className="p-1.5 text-ws-400 hover:text-brand-600 hover:bg-brand-50 rounded transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
