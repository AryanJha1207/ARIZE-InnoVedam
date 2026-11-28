/**
 * RIPPLE Access Control & Confidentiality Management
 * ----------------------------------------------------
 * Role-Based Access Control (RBAC), fine-grained permission matrix,
 * confidentiality classification tiers, and zero-leakage access simulation.
 */

import React, { useState } from 'react'
import {
  type RoleRecord,
  type AccessPolicyRecord,
  type UserAccessRecord,
} from './data'
import { useRippleStore } from '@/context/rippleStore'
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
  const {
    roles, userAccess: users, policies,
    saveRole, duplicateRole: storeDuplicateRole, deleteRole: storeDeleteRole,
    toggleRolePermission, changeUserRole: storeChangeUserRole,
    toggleUserAccessStatus, savePolicy, togglePolicyStatus: storeTogglePolicyStatus,
  } = useRippleStore()

  // ── Navigation & Modals ──
  const [activeTab, setActiveTab] = useState<AccessTab>('roles')
  const [selectedRoleId, setSelectedRoleId] = useState<string>('ROLE-ADMIN')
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
    saveRole(roleRecord)
    if (!isExisting) setSelectedRoleId(roleRecord.id)
    if (isExisting) {
      success('Role Updated', `Permissions and details saved for ${roleRecord.name}.`)
    } else {
      success('Role Created', `Custom role ${roleRecord.name} is now available.`)
    }
  }

  const handleDuplicateRole = (sourceRole: RoleRecord) => {
    const dup = storeDuplicateRole(sourceRole)
    setSelectedRoleId(dup.id)
    info('Role Duplicated', `Created editable copy: ${sourceRole.name} (Copy)`)
  }

  const handleDeleteRole = (roleId: string) => {
    const role = roles.find((r) => r.id === roleId)
    if (!role || role.isSystem) return
    storeDeleteRole(roleId)
    if (selectedRoleId === roleId) setSelectedRoleId('ROLE-ADMIN')
    info('Role Deleted', `Custom role "${role.name}" was removed.`)
  }

  const handleTogglePermission = (permissionKey: string) => {
    toggleRolePermission(selectedRoleId, permissionKey)
  }

  // ── User Access Handlers ──
  const handleChangeUserRole = (employeeId: string, newRoleId: string) => {
    const targetRole = roles.find((r) => r.id === newRoleId)
    if (!targetRole) return
    storeChangeUserRole(employeeId, newRoleId)
    if (selectedUserForDrawer?.employeeId === employeeId) {
      setSelectedUserForDrawer((prev) =>
        prev ? { ...prev, roleId: targetRole.id, roleName: targetRole.name } : null
      )
    }
    const emp = users.find((u) => u.employeeId === employeeId)
    success('Role Reassigned', `${emp?.name} is now assigned as ${targetRole.name}.`)
  }

  const handleToggleUserStatus = (employeeId: string) => {
    toggleUserAccessStatus(employeeId)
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
    savePolicy(policyRecord)
    if (isExisting) {
      success('Policy Saved', `${policyRecord.name} updated.`)
    } else {
      success('Policy Created', `${policyRecord.name} activated.`)
    }
  }

  const handleTogglePolicyStatus = (policyId: string) => {
    storeTogglePolicyStatus(policyId)
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
      {/* Demonstration Banner */}
      <div className="bg-brand-50 border border-brand-200 text-ws-800 text-xs px-4 py-2.5 rounded-lg flex items-center justify-between gap-3">
        <div>
          <span className="font-semibold text-brand-700">Demonstration Environment</span> — Role-based permission controls and confidentiality boundary simulation. Frontend governance state; not actual server authentication.
        </div>
        <span className="font-mono text-[11px] text-brand-700 font-medium shrink-0">RBAC Security Engine</span>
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
