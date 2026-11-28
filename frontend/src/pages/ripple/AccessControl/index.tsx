/**
 * RIPPLE Access Control & Confidentiality Management
 * ----------------------------------------------------
 * Role-Based Access Control (RBAC), fine-grained permission matrix,
 * confidentiality classification tiers, and zero-leakage access simulation.
 */

import React, { useState } from 'react'
import {
  INITIAL_ROLES,
  INITIAL_POLICIES,
  INITIAL_USER_ACCESS,
  type RoleRecord,
  type AccessPolicyRecord,
  type UserAccessRecord,
} from './data'
import { AccessControlHeader, type AccessTab } from './components/AccessControlHeader'
import { AccessMetrics } from './components/AccessMetrics'
import { RolesManager } from './components/RolesManager'
import { PermissionMatrix } from './components/PermissionMatrix'
import { UserAccessDirectory } from './components/UserAccessDirectory'
import { UserAccessDrawer } from './components/UserAccessDrawer'
import { ConfidentialitySection } from './components/ConfidentialitySection'
import { AccessPreview } from './components/AccessPreview'
import { RoleModal } from './components/RoleModal'
import { PolicyModal } from './components/PolicyModal'
import { useRippleToast } from '@/context/toast'

const AccessControl: React.FC = () => {
  const { success, info } = useRippleToast()

  // ── Master State ──
  const [roles, setRoles] = useState<RoleRecord[]>(INITIAL_ROLES)
  const [selectedRoleId, setSelectedRoleId] = useState<string>('ROLE-ADMIN')
  const [users, setUsers] = useState<UserAccessRecord[]>(INITIAL_USER_ACCESS)
  const [policies, setPolicies] = useState<AccessPolicyRecord[]>(INITIAL_POLICIES)

  // ── Navigation & Modals ──
  const [activeTab, setActiveTab] = useState<AccessTab>('roles')
  const [selectedUserForDrawer, setSelectedUserForDrawer] = useState<UserAccessRecord | null>(null)
  const [showRoleModal, setShowRoleModal] = useState(false)
  const [roleToEdit, setRoleToEdit] = useState<RoleRecord | null>(null)
  const [showPolicyModal, setShowPolicyModal] = useState(false)
  const [policyToEdit, setPolicyToEdit] = useState<AccessPolicyRecord | null>(null)

  const selectedRole = roles.find((r) => r.id === selectedRoleId) || roles[0]

  // ── Role Handlers ──
  const handleOpenAddRole = () => {
    setRoleToEdit(null)
    setShowRoleModal(true)
  }

  const handleOpenEditRole = (role: RoleRecord) => {
    setRoleToEdit(role)
    setShowRoleModal(true)
  }

  const handleSaveRole = (roleRecord: RoleRecord) => {
    const isExisting = roles.some((r) => r.id === roleRecord.id)

    if (isExisting) {
      setRoles((prev) => prev.map((r) => (r.id === roleRecord.id ? roleRecord : r)))
      success('Role Updated', `Permissions and details saved for ${roleRecord.name}.`)
    } else {
      setRoles((prev) => [...prev, roleRecord])
      setSelectedRoleId(roleRecord.id)
      success('Role Created', `Custom role ${roleRecord.name} is now available.`)
    }
  }

  const handleDuplicateRole = (sourceRole: RoleRecord) => {
    const newId = `ROLE-COPY-${Date.now().toString().slice(-4)}`
    const duplicatedRole: RoleRecord = {
      ...sourceRole,
      id: newId,
      name: `${sourceRole.name} (Copy)`,
      isSystem: false,
      accessLevel: 'Custom',
      status: 'active',
      permissions: [...sourceRole.permissions],
    }

    setRoles((prev) => [...prev, duplicatedRole])
    setSelectedRoleId(newId)
    info('Role Duplicated', `Created editable copy: ${duplicatedRole.name}`)
  }

  const handleDeleteRole = (roleId: string) => {
    const role = roles.find((r) => r.id === roleId)
    if (!role || role.isSystem) return

    setRoles((prev) => prev.filter((r) => r.id !== roleId))
    if (selectedRoleId === roleId) {
      setSelectedRoleId('ROLE-ADMIN')
    }
    info('Role Deleted', `Custom role "${role.name}" was removed.`)
  }

  const handleTogglePermission = (permissionKey: string) => {
    setRoles((prev) =>
      prev.map((role) => {
        if (role.id !== selectedRoleId) return role
        const has = role.permissions.includes(permissionKey)
        const updated = has
          ? role.permissions.filter((k) => k !== permissionKey)
          : [...role.permissions, permissionKey]
        return { ...role, permissions: updated }
      })
    )
  }

  // ── User Access Handlers ──
  const handleChangeUserRole = (employeeId: string, newRoleId: string) => {
    const targetRole = roles.find((r) => r.id === newRoleId)
    if (!targetRole) return

    setUsers((prev) =>
      prev.map((u) =>
        u.employeeId === employeeId
          ? { ...u, roleId: targetRole.id, roleName: targetRole.name }
          : u
      )
    )

    if (selectedUserForDrawer?.employeeId === employeeId) {
      setSelectedUserForDrawer((prev) =>
        prev ? { ...prev, roleId: targetRole.id, roleName: targetRole.name } : null
      )
    }

    const emp = users.find((u) => u.employeeId === employeeId)
    success('Role Reassigned', `${emp?.name} is now assigned as ${targetRole.name}.`)
  }

  const handleToggleUserStatus = (employeeId: string) => {
    setUsers((prev) =>
      prev.map((u) => {
        if (u.employeeId !== employeeId) return u
        const nextStatus = u.accountStatus === 'suspended' ? 'active' : 'suspended'
        return { ...u, accountStatus: nextStatus }
      })
    )

    if (selectedUserForDrawer?.employeeId === employeeId) {
      setSelectedUserForDrawer((prev) => {
        if (!prev) return null
        const nextStatus = prev.accountStatus === 'suspended' ? 'active' : 'suspended'
        return { ...prev, accountStatus: nextStatus }
      })
    }

    const emp = users.find((u) => u.employeeId === employeeId)
    const isNowSuspended = emp?.accountStatus !== 'suspended'
    if (isNowSuspended) {
      info('Account Suspended', `Access temporarily blocked for ${emp?.name}.`)
    } else {
      success('Account Reactivated', `Active permissions restored for ${emp?.name}.`)
    }
  }

  // ── Policy Handlers ──
  const handleOpenCreatePolicy = () => {
    setPolicyToEdit(null)
    setShowPolicyModal(true)
  }

  const handleOpenEditPolicy = (policy: AccessPolicyRecord) => {
    setPolicyToEdit(policy)
    setShowPolicyModal(true)
  }

  const handleSavePolicy = (policyRecord: AccessPolicyRecord) => {
    const isExisting = policies.some((p) => p.id === policyRecord.id)

    if (isExisting) {
      setPolicies((prev) => prev.map((p) => (p.id === policyRecord.id ? policyRecord : p)))
      success('Policy Saved', `${policyRecord.name} updated.`)
    } else {
      setPolicies((prev) => [...prev, policyRecord])
      success('Policy Created', `${policyRecord.name} activated.`)
    }
  }

  const handleTogglePolicyStatus = (policyId: string) => {
    setPolicies((prev) =>
      prev.map((p) => {
        if (p.id !== policyId) return p
        const next = p.status === 'active' ? 'inactive' : 'active'
        return { ...p, status: next }
      })
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Demonstration Banner */}
      <div className="bg-purple-50 border border-purple-200 text-purple-900 text-xs px-4 py-2.5 rounded-lg flex items-center justify-between">
        <div>
          <span className="font-semibold">Demonstration Environment</span> — Role-based permission controls and confidentiality boundary simulation. Frontend governance state; not actual server authentication.
        </div>
        <span className="font-mono text-[11px] text-purple-700 font-medium">RBAC Security Engine</span>
      </div>

      {/* Page Header */}
      <AccessControlHeader
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onAddRole={handleOpenAddRole}
        users={users}
        roles={roles}
        policies={policies}
      />

      {/* Metrics Cards */}
      <AccessMetrics users={users} roles={roles} policies={policies} />

      {/* ── TAB 1: ROLES & PERMISSIONS ── */}
      {activeTab === 'roles' && (
        <div className="space-y-6">
          <RolesManager
            roles={roles}
            users={users}
            selectedRoleId={selectedRoleId}
            onSelectRole={setSelectedRoleId}
            onEditRole={handleOpenEditRole}
            onDuplicateRole={handleDuplicateRole}
            onDeleteRole={handleDeleteRole}
          />

          <PermissionMatrix
            role={selectedRole}
            onTogglePermission={handleTogglePermission}
          />
        </div>
      )}

      {/* ── TAB 2: USER ACCESS DIRECTORY ── */}
      {activeTab === 'users' && (
        <UserAccessDirectory
          users={users}
          roles={roles}
          onSelectUser={setSelectedUserForDrawer}
          onChangeUserRole={handleChangeUserRole}
          onToggleUserStatus={handleToggleUserStatus}
        />
      )}

      {/* ── TAB 3: CONFIDENTIALITY POLICIES ── */}
      {activeTab === 'confidentiality' && (
        <ConfidentialitySection
          policies={policies}
          onCreatePolicy={handleOpenCreatePolicy}
          onEditPolicy={handleOpenEditPolicy}
          onTogglePolicyStatus={handleTogglePolicyStatus}
        />
      )}

      {/* ── TAB 4: ACCESS PREVIEW SIMULATION ── */}
      {activeTab === 'preview' && (
        <AccessPreview users={users} roles={roles} />
      )}

      {/* ── DRAWERS & MODALS ── */}
      {/* User Access Profile Drawer */}
      <UserAccessDrawer
        user={selectedUserForDrawer}
        roles={roles}
        policies={policies}
        onClose={() => setSelectedUserForDrawer(null)}
        onChangeRole={handleChangeUserRole}
        onToggleStatus={handleToggleUserStatus}
      />

      {/* Create / Edit Role Modal */}
      <RoleModal
        open={showRoleModal}
        onClose={() => {
          setShowRoleModal(false)
          setRoleToEdit(null)
        }}
        onSave={handleSaveRole}
        initialRole={roleToEdit}
      />

      {/* Create / Edit Policy Modal */}
      <PolicyModal
        open={showPolicyModal}
        onClose={() => {
          setShowPolicyModal(false)
          setPolicyToEdit(null)
        }}
        onSave={handleSavePolicy}
        initialPolicy={policyToEdit}
        existingPolicies={policies}
        availableRoles={roles}
      />
    </div>
  )
}

export default AccessControl
