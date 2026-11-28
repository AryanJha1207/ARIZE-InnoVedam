import React from 'react'
import { Users, Key, Shield, AlertTriangle } from 'lucide-react'
import type { UserAccessRecord, RoleRecord, AccessPolicyRecord } from '../data'

interface Props {
  users: UserAccessRecord[]
  roles: RoleRecord[]
  policies: AccessPolicyRecord[]
}

const MetricCard: React.FC<{
  icon: React.FC<{ className?: string }>
  label: string
  value: number
  sub: string
  accent: string
}> = ({ icon: Icon, label, value, sub, accent }) => (
  <div className="bg-white rounded-xl border border-ws-100 p-5 shadow-xs flex items-start gap-4">
    <div className={`p-2.5 rounded-lg ${accent}`}>
      <Icon className="w-5 h-5 text-current" />
    </div>
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-ws-500">{label}</p>
      <p className="text-2xl font-bold text-ws-900 mt-0.5">{value}</p>
      <p className="text-xs text-ws-400 mt-0.5">{sub}</p>
    </div>
  </div>
)

export const AccessMetrics: React.FC<Props> = ({ users, roles, policies }) => {
  const totalUsers = users.length
  const activeRoles = roles.filter((r) => r.status === 'active').length
  const confidentialPolicies = policies.filter(
    (p) => p.status === 'active' && (p.confidentialityLevel === 'Confidential' || p.confidentialityLevel === 'Highly Confidential')
  ).length
  const pendingReviews = users.filter((u) => u.accountStatus === 'pending_review' || u.accountStatus === 'suspended').length

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <MetricCard
        icon={Users}
        label="Total Users"
        value={totalUsers}
        sub="provisioned accounts"
        accent="bg-brand-50 text-brand-600"
      />
      <MetricCard
        icon={Key}
        label="Active Roles"
        value={activeRoles}
        sub={`${roles.length} roles total`}
        accent="bg-blue-50 text-blue-600"
      />
      <MetricCard
        icon={Shield}
        label="Confidential Policies"
        value={confidentialPolicies}
        sub="strict zero-leakage rules"
        accent="bg-purple-50 text-purple-600"
      />
      <MetricCard
        icon={AlertTriangle}
        label="Pending Access Reviews"
        value={pendingReviews}
        sub={pendingReviews === 0 ? 'All accounts verified' : 'Requires security audit'}
        accent="bg-amber-50 text-amber-600"
      />
    </div>
  )
}
