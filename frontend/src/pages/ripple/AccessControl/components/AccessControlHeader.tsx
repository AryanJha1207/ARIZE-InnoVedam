import React from 'react'
import { ShieldCheck, Plus, Download, Key, Users, Eye } from 'lucide-react'
import { Button } from '@/components/ui'
import type { UserAccessRecord, RoleRecord, AccessPolicyRecord } from '../data'
import { exportAccessReportCSV } from '../utils'

export type AccessTab = 'roles' | 'users' | 'confidentiality' | 'preview'

interface Props {
  activeTab: AccessTab
  onTabChange: (tab: AccessTab) => void
  onAddRole: () => void
  users: UserAccessRecord[]
  roles: RoleRecord[]
  policies: AccessPolicyRecord[]
}

export const AccessControlHeader: React.FC<Props> = ({
  activeTab,
  onTabChange,
  onAddRole,
  users,
  roles,
  policies,
}) => (
  <div className="flex flex-col gap-4">
    {/* Top Row */}
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold text-ws-900 tracking-tight">Access Control</h1>
        <p className="mt-0.5 text-sm text-ws-500">
          Manage organizational roles, permissions and confidential information visibility.
        </p>
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          leadingIcon={<Download className="w-3.5 h-3.5" />}
          onClick={() => exportAccessReportCSV(users, roles, policies)}
        >
          Export Report
        </Button>
        <Button
          variant="primary"
          size="sm"
          leadingIcon={<Plus className="w-3.5 h-3.5" />}
          onClick={onAddRole}
        >
          Add Role
        </Button>
      </div>
    </div>

    {/* Primary Navigation Tabs */}
    <div className="flex items-center gap-2 border-b border-ws-200 pb-px overflow-x-auto">
      <button
        onClick={() => onTabChange('roles')}
        className={`flex items-center gap-2 px-3 py-2 text-sm font-medium border-b-2 transition-all -mb-px shrink-0 ${
          activeTab === 'roles'
            ? 'border-brand-600 text-brand-700 font-semibold'
            : 'border-transparent text-ws-500 hover:text-ws-800 hover:border-ws-300'
        }`}
      >
        <Key className="w-4 h-4" />
        <span>Roles & Permissions</span>
        <span className="text-xs px-2 py-0.5 rounded-full bg-ws-100 text-ws-600 font-semibold">
          {roles.length}
        </span>
      </button>

      <button
        onClick={() => onTabChange('users')}
        className={`flex items-center gap-2 px-3 py-2 text-sm font-medium border-b-2 transition-all -mb-px shrink-0 ${
          activeTab === 'users'
            ? 'border-brand-600 text-brand-700 font-semibold'
            : 'border-transparent text-ws-500 hover:text-ws-800 hover:border-ws-300'
        }`}
      >
        <Users className="w-4 h-4" />
        <span>User Access Directory</span>
        <span className="text-xs px-2 py-0.5 rounded-full bg-ws-100 text-ws-600 font-semibold">
          {users.length}
        </span>
      </button>

      <button
        onClick={() => onTabChange('confidentiality')}
        className={`flex items-center gap-2 px-3 py-2 text-sm font-medium border-b-2 transition-all -mb-px shrink-0 ${
          activeTab === 'confidentiality'
            ? 'border-brand-600 text-brand-700 font-semibold'
            : 'border-transparent text-ws-500 hover:text-ws-800 hover:border-ws-300'
        }`}
      >
        <ShieldCheck className="w-4 h-4" />
        <span>Confidentiality Policies</span>
        <span className="text-xs px-2 py-0.5 rounded-full bg-ws-100 text-ws-600 font-semibold">
          {policies.length}
        </span>
      </button>

      <button
        onClick={() => onTabChange('preview')}
        className={`flex items-center gap-2 px-3 py-2 text-sm font-medium border-b-2 transition-all -mb-px shrink-0 ${
          activeTab === 'preview'
            ? 'border-brand-600 text-brand-700 font-semibold'
            : 'border-transparent text-ws-500 hover:text-ws-800 hover:border-ws-300'
        }`}
      >
        <Eye className="w-4 h-4" />
        <span>Access Preview</span>
        <span className="text-[10px] px-1.5 py-0.2 rounded bg-purple-50 text-purple-700 font-bold uppercase tracking-wider">
          Simulation
        </span>
      </button>
    </div>
  </div>
)
