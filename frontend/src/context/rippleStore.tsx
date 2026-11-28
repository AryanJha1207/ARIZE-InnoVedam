/**
 * RIPPLE Unified Frontend Store
 * -----------------------------
 * Centralized client-side state & localStorage persistence synchronizing:
 * - Decisions
 * - Notifications
 * - Tasks (My Tasks)
 * - Employees & Teams
 * - Access Control (Roles, Policies, User Access)
 * - Audit History (Simulated Frontend Activity)
 *
 * Frontend-only architecture — no backend, no database, no external APIs.
 */

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { initialDecisions, type DecisionRecord, type DecisionStatus } from '@/pages/ripple/Decisions/data'
import { initialNotifications, type NotificationRecord } from '@/pages/ripple/Notifications/data'
import { DEMO_TASKS, type TaskRecord, type TaskStatus } from '@/pages/ripple/MyTasks/data'
import {
  INITIAL_EMPLOYEES,
  INITIAL_TEAMS,
  type EmployeeRecord,
  type TeamRecord,
} from '@/pages/ripple/Employees/data'
import {
  INITIAL_ROLES,
  INITIAL_POLICIES,
  INITIAL_USER_ACCESS,
  type RoleRecord,
  type AccessPolicyRecord,
  type UserAccessRecord,
} from '@/pages/ripple/AccessControl/data'
import {
  DEMO_AUDIT_EVENTS,
  type AuditEventRecord,
  type AuditCategory,
  type AuditSeverity,
  type AuditOutcome,
} from '@/pages/ripple/AuditHistory/data'

export const UNIFIED_STORE_KEY = 'ripple_unified_store_v1'

export interface RippleStoreState {
  decisions: DecisionRecord[]
  notifications: NotificationRecord[]
  tasks: TaskRecord[]
  employees: EmployeeRecord[]
  teams: TeamRecord[]
  roles: RoleRecord[]
  policies: AccessPolicyRecord[]
  userAccess: UserAccessRecord[]
  auditEvents: AuditEventRecord[]
}

function getInitialState(): RippleStoreState {
  return {
    decisions: initialDecisions,
    notifications: initialNotifications,
    tasks: DEMO_TASKS,
    employees: INITIAL_EMPLOYEES,
    teams: INITIAL_TEAMS,
    roles: INITIAL_ROLES,
    policies: INITIAL_POLICIES,
    userAccess: INITIAL_USER_ACCESS,
    auditEvents: DEMO_AUDIT_EVENTS,
  }
}

function loadStoreState(): RippleStoreState {
  const defaults = getInitialState()
  try {
    const raw = localStorage.getItem(UNIFIED_STORE_KEY)
    if (!raw) return defaults
    const parsed = JSON.parse(raw) as Partial<RippleStoreState>
    return {
      decisions: Array.isArray(parsed.decisions) && parsed.decisions.length > 0 ? parsed.decisions : defaults.decisions,
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : defaults.notifications,
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : defaults.tasks,
      employees: Array.isArray(parsed.employees) && parsed.employees.length > 0 ? parsed.employees : defaults.employees,
      teams: Array.isArray(parsed.teams) && parsed.teams.length > 0 ? parsed.teams : defaults.teams,
      roles: Array.isArray(parsed.roles) && parsed.roles.length > 0 ? parsed.roles : defaults.roles,
      policies: Array.isArray(parsed.policies) ? parsed.policies : defaults.policies,
      userAccess: Array.isArray(parsed.userAccess) && parsed.userAccess.length > 0 ? parsed.userAccess : defaults.userAccess,
      auditEvents: Array.isArray(parsed.auditEvents) ? parsed.auditEvents : defaults.auditEvents,
    }
  } catch {
    // Safe fallback if localStorage is missing or corrupted
    return defaults
  }
}

function buildAuditEvent(
  existing: AuditEventRecord[],
  params: {
    title: string
    category: AuditCategory
    eventType: string
    actor?: string
    actorRole?: string
    actorId?: string
    relatedEntity: AuditEventRecord['relatedEntity']
    shortDescription: string
    fullDescription?: string
    action: string
    previousValue?: string
    newValue?: string
    outcome?: AuditOutcome
    severity?: AuditSeverity
  }
): AuditEventRecord {
  const nextNum = existing.length + 1
  const id = `AUD-2026-${String(nextNum).padStart(3, '0')}`
  return {
    id,
    title: params.title,
    category: params.category,
    eventType: params.eventType,
    actor: params.actor ?? 'Alexandra Chen',
    actorRole: params.actorRole ?? 'VP People & Culture',
    actorId: params.actorId ?? 'E030',
    timestamp: new Date().toISOString(),
    relatedEntity: params.relatedEntity,
    shortDescription: params.shortDescription,
    fullDescription: params.fullDescription ?? params.shortDescription,
    action: params.action,
    previousValue: params.previousValue,
    newValue: params.newValue,
    outcome: params.outcome ?? 'success',
    severity: params.severity ?? 'medium',
    ipAddress: '10.0.1.15 (Frontend Demo)',
  }
}

function mapEmployeeRoleToAccessRole(empRole: EmployeeRecord['role'], roles: RoleRecord[]): RoleRecord {
  const map: Record<EmployeeRecord['role'], string> = {
    Executive: 'ROLE-EXEC',
    Manager: 'ROLE-DEC-OWNER',
    Lead: 'ROLE-TEAM-LEAD',
    Specialist: 'ROLE-EMPLOYEE',
    Associate: 'ROLE-EMPLOYEE',
  }
  const targetId = map[empRole] || 'ROLE-EMPLOYEE'
  return roles.find((r) => r.id === targetId) ?? roles[0]
}

interface RippleStoreContextType extends RippleStoreState {
  // Decisions
  createDecision: (decision: DecisionRecord) => void
  updateDecision: (decision: DecisionRecord) => void
  transitionDecisionStatus: (
    id: string,
    nextStatus: DecisionStatus,
    actorName?: string,
    actorRole?: string,
    note?: string
  ) => void

  // Notifications
  markNotificationRead: (id: string) => void
  markAllNotificationsRead: () => void
  acknowledgeNotification: (id: string) => void

  // Tasks
  updateTaskStatus: (id: string, status: TaskStatus, completedNote?: string) => void

  // Employees & Teams
  saveEmployee: (emp: EmployeeRecord) => void
  saveTeam: (team: TeamRecord) => void
  assignTeamMember: (teamId: string, employeeId: string) => void
  removeTeamMember: (employeeId: string) => void
  changeTeamLeader: (teamId: string, leaderId: string) => void

  // Access Control
  saveRole: (role: RoleRecord) => void
  duplicateRole: (sourceRole: RoleRecord) => RoleRecord
  deleteRole: (roleId: string) => void
  toggleRolePermission: (roleId: string, permissionKey: string) => void
  changeUserRole: (employeeId: string, newRoleId: string) => void
  toggleUserAccessStatus: (employeeId: string) => void
  savePolicy: (policy: AccessPolicyRecord) => void
  togglePolicyStatus: (policyId: string) => void

  // Store Lifecycle
  resetDemoData: () => void
}

const RippleStoreContext = createContext<RippleStoreContextType | null>(null)

export const RippleStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<RippleStoreState>(loadStoreState)

  // Persist unified state to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(UNIFIED_STORE_KEY, JSON.stringify(state))
    } catch {
      // ignore quota errors
    }
  }, [state])

  // ── DECISIONS ─────────────────────────────────────────────────────────────
  const createDecision = useCallback((decision: DecisionRecord) => {
    setState((prev) => {
      if (prev.decisions.some((d) => d.id === decision.id)) return prev
      const audit = buildAuditEvent(prev.auditEvents, {
        title: `Decision Created: ${decision.title}`,
        category: 'Decisions',
        eventType: 'decision_created',
        actor: decision.owner,
        actorRole: decision.ownerRole,
        relatedEntity: {
          type: 'decision',
          id: decision.id,
          name: decision.title,
          route: `/decisions?decision=${decision.id}`,
        },
        shortDescription: `Created ${decision.status} decision charter (${decision.priority} priority).`,
        action: 'Decision Charter Creation',
        newValue: `Status: ${decision.status}`,
        severity: decision.priority === 'critical' ? 'high' : 'low',
      })
      return {
        ...prev,
        decisions: [decision, ...prev.decisions],
        auditEvents: [audit, ...prev.auditEvents],
      }
    })
  }, [])

  const updateDecision = useCallback((decision: DecisionRecord) => {
    setState((prev) => {
      const existing = prev.decisions.find((d) => d.id === decision.id)
      if (!existing) return prev
      const audit = buildAuditEvent(prev.auditEvents, {
        title: `Decision Edited: ${decision.title}`,
        category: 'Decisions',
        eventType: 'decision_edited',
        actor: decision.owner,
        actorRole: decision.ownerRole,
        relatedEntity: {
          type: 'decision',
          id: decision.id,
          name: decision.title,
          route: `/decisions?decision=${decision.id}`,
        },
        shortDescription: 'Updated decision charter details and downstream scope.',
        action: 'Decision Charter Update',
        previousValue: existing.title,
        newValue: decision.title,
        severity: 'low',
      })
      return {
        ...prev,
        decisions: prev.decisions.map((d) => (d.id === decision.id ? decision : d)),
        auditEvents: [audit, ...prev.auditEvents],
      }
    })
  }, [])

  const transitionDecisionStatus = useCallback(
    (
      id: string,
      nextStatus: DecisionStatus,
      actorName = 'Alexandra Chen',
      actorRole = 'VP People & Culture',
      note?: string
    ) => {
      setState((prev) => {
        const target = prev.decisions.find((d) => d.id === id)
        if (!target) return prev

        const actionMap: Record<DecisionStatus, string> = {
          draft: 'Reverted to Draft',
          pending_approval: 'Submitted for Approval',
          approved: 'Decision Approved',
          rejected: 'Decision Rejected',
          reversed: 'Decision Reversed',
        }
        const eventTypeMap: Record<DecisionStatus, string> = {
          draft: 'decision_edited',
          pending_approval: 'decision_submitted',
          approved: 'decision_approved',
          rejected: 'decision_rejected',
          reversed: 'decision_reversed',
        }

        const newTimelineEvent = {
          id: `TL-${Date.now()}`,
          action: actionMap[nextStatus],
          actor: actorName,
          actorRole,
          timestamp: new Date().toISOString(),
          note: note || `Status transitioned from ${target.status} to ${nextStatus}`,
          statusAfter: nextStatus,
        }

        const updatedDecisions = prev.decisions.map((d) =>
          d.id === id
            ? { ...d, status: nextStatus, timeline: [...d.timeline, newTimelineEvent] }
            : d
        )

        // Sync notifications if decision is reversed
        const updatedNotifications =
          nextStatus === 'reversed'
            ? prev.notifications.map((n) =>
                n.relatedDecisionId === id ? { ...n, isReversedDecision: true } : n
              )
            : prev.notifications

        const audit = buildAuditEvent(prev.auditEvents, {
          title: `${actionMap[nextStatus]}: ${target.title}`,
          category: 'Decisions',
          eventType: eventTypeMap[nextStatus],
          actor: actorName,
          actorRole,
          relatedEntity: {
            type: 'decision',
            id: target.id,
            name: target.title,
            route: `/decisions?decision=${target.id}`,
          },
          shortDescription: `${actionMap[nextStatus]} (${target.id}).`,
          action: actionMap[nextStatus],
          previousValue: `Status: ${target.status}`,
          newValue: `Status: ${nextStatus}`,
          outcome: nextStatus === 'reversed' ? 'warning' : 'success',
          severity: nextStatus === 'reversed' ? 'critical' : nextStatus === 'approved' ? 'high' : 'medium',
        })

        return {
          ...prev,
          decisions: updatedDecisions,
          notifications: updatedNotifications,
          auditEvents: [audit, ...prev.auditEvents],
        }
      })
    },
    []
  )

  // ── NOTIFICATIONS ─────────────────────────────────────────────────────────
  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }))
  }, [])

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => {
      const unreadCount = prev.notifications.filter((n) => !n.read).length
      if (unreadCount === 0) return prev
      const audit = buildAuditEvent(prev.auditEvents, {
        title: `Marked ${unreadCount} Notifications as Read`,
        category: 'Notifications',
        eventType: 'notifications_read_all',
        relatedEntity: {
          type: 'system',
          id: 'NTF-CENTER',
          name: 'Notification Center',
          route: '/notifications',
        },
        shortDescription: `Cleared unread status for ${unreadCount} notifications.`,
        action: 'Bulk Mark as Read',
        severity: 'low',
      })
      return {
        ...prev,
        notifications: prev.notifications.map((n) => ({ ...n, read: true })),
        auditEvents: [audit, ...prev.auditEvents],
      }
    })
  }, [])

  const acknowledgeNotification = useCallback((id: string) => {
    setState((prev) => {
      const target = prev.notifications.find((n) => n.id === id)
      if (!target) return prev
      const now = new Date().toISOString()
      const audit = buildAuditEvent(prev.auditEvents, {
        title: `Notification Acknowledged: ${target.title}`,
        category: 'Notifications',
        eventType: 'notification_acknowledged',
        relatedEntity: target.relatedDecisionId
          ? {
              type: 'decision',
              id: target.relatedDecisionId,
              name: target.relatedDecisionTitle || target.relatedDecisionId,
              route: `/decisions?decision=${target.relatedDecisionId}`,
            }
          : {
              type: 'system',
              id: target.id,
              name: target.title,
              route: '/notifications',
            },
        shortDescription: `Acknowledged ${target.id} (${target.title}).`,
        action: 'Notification Acknowledgement',
        previousValue: `Ack: ${target.acknowledgementStatus}`,
        newValue: 'Ack: acknowledged',
        severity: 'low',
      })
      return {
        ...prev,
        notifications: prev.notifications.map((n) =>
          n.id === id
            ? { ...n, read: true, acknowledgementStatus: 'acknowledged', acknowledgedAt: now }
            : n
        ),
        auditEvents: [audit, ...prev.auditEvents],
      }
    })
  }, [])

  // ── TASKS ─────────────────────────────────────────────────────────────────
  const updateTaskStatus = useCallback((id: string, status: TaskStatus, completedNote?: string) => {
    setState((prev) => {
      const target = prev.tasks.find((t) => t.id === id)
      if (!target) return prev

      const updatedTasks = prev.tasks.map((t) =>
        t.id === id
          ? {
              ...t,
              status,
              ...(status === 'completed'
                ? {
                    completedDate: new Date().toISOString().slice(0, 10),
                    actualHours: t.estimatedHours,
                    ...(completedNote ? { completedNote } : {}),
                  }
                : {}),
            }
          : t
      )

      const audit = buildAuditEvent(prev.auditEvents, {
        title: `Task ${status === 'completed' ? 'Completed' : 'Updated'}: ${target.title}`,
        category: 'Tasks',
        eventType: status === 'completed' ? 'task_completed' : 'task_updated',
        relatedEntity: {
          type: 'task',
          id: target.id,
          name: target.title,
          route: `/my-tasks?task=${target.id}`,
        },
        shortDescription: `Transitioned ${target.id} from ${target.status} to ${status}.`,
        action: 'Task Status Transition',
        previousValue: `Status: ${target.status}`,
        newValue: `Status: ${status}`,
        severity: status === 'blocked' ? 'high' : 'low',
      })

      return {
        ...prev,
        tasks: updatedTasks,
        auditEvents: [audit, ...prev.auditEvents],
      }
    })
  }, [])

  // ── EMPLOYEES & TEAMS ─────────────────────────────────────────────────────
  const saveEmployee = useCallback((emp: EmployeeRecord) => {
    setState((prev) => {
      const isExisting = prev.employees.some((e) => e.id === emp.id)
      const nextEmployees = isExisting
        ? prev.employees.map((e) => (e.id === emp.id ? emp : e))
        : [emp, ...prev.employees]

      // Recompute team member counts accurately
      const nextTeams = prev.teams.map((t) => ({
        ...t,
        memberCount: nextEmployees.filter((e) => e.teamId === t.id || e.team === t.name).length,
      }))

      // Sync Access Control userAccess record
      const mappedRole = mapEmployeeRoleToAccessRole(emp.role, prev.roles)
      const accessExists = prev.userAccess.some((u) => u.employeeId === emp.id)
      const nextUserAccess = accessExists
        ? prev.userAccess.map((u) =>
            u.employeeId === emp.id
              ? {
                  ...u,
                  name: emp.name,
                  email: emp.email,
                  team: emp.team,
                  department: emp.department,
                  clearance: emp.clearance,
                }
              : u
          )
        : [
            {
              employeeId: emp.id,
              name: emp.name,
              email: emp.email,
              team: emp.team,
              department: emp.department,
              roleId: mappedRole.id,
              roleName: mappedRole.name,
              clearance: emp.clearance,
              accountStatus: emp.status === 'active' ? ('active' as const) : ('pending_review' as const),
              lastActivity: 'Just provisioned',
            },
            ...prev.userAccess,
          ]

      const audit = buildAuditEvent(prev.auditEvents, {
        title: `${isExisting ? 'Employee Updated' : 'Employee Provisioned'}: ${emp.name}`,
        category: 'Employees & Teams',
        eventType: isExisting ? 'employee_updated' : 'employee_created',
        relatedEntity: {
          type: 'employee',
          id: emp.id,
          name: emp.name,
          route: '/employees',
        },
        shortDescription: `${isExisting ? 'Updated' : 'Added'} ${emp.name} (${emp.jobTitle}, ${emp.team}).`,
        action: isExisting ? 'Employee Record Update' : 'Employee Provisioning',
        severity: 'low',
      })

      return {
        ...prev,
        employees: nextEmployees,
        teams: nextTeams,
        userAccess: nextUserAccess,
        auditEvents: [audit, ...prev.auditEvents],
      }
    })
  }, [])

  const saveTeam = useCallback((team: TeamRecord) => {
    setState((prev) => {
      const isExisting = prev.teams.some((t) => t.id === team.id)
      const memberCount = prev.employees.filter((e) => e.teamId === team.id || e.team === team.name).length
      const normalizedTeam = { ...team, memberCount: Math.max(memberCount, team.memberCount) }

      const nextTeams = isExisting
        ? prev.teams.map((t) => (t.id === team.id ? normalizedTeam : t))
        : [...prev.teams, normalizedTeam]

      const audit = buildAuditEvent(prev.auditEvents, {
        title: `${isExisting ? 'Team Updated' : 'Team Created'}: ${team.name}`,
        category: 'Employees & Teams',
        eventType: isExisting ? 'team_updated' : 'team_created',
        relatedEntity: {
          type: 'team',
          id: team.id,
          name: team.name,
          route: '/employees',
        },
        shortDescription: `${isExisting ? 'Updated' : 'Created'} team ${team.name} in ${team.department}.`,
        action: isExisting ? 'Team Configuration Update' : 'Team Creation',
        severity: 'low',
      })

      return {
        ...prev,
        teams: nextTeams,
        auditEvents: [audit, ...prev.auditEvents],
      }
    })
  }, [])

  const assignTeamMember = useCallback((teamId: string, employeeId: string) => {
    setState((prev) => {
      const targetTeam = prev.teams.find((t) => t.id === teamId)
      const targetEmp = prev.employees.find((e) => e.id === employeeId)
      if (!targetTeam || !targetEmp) return prev

      const nextEmployees = prev.employees.map((e) =>
        e.id === employeeId
          ? { ...e, teamId: targetTeam.id, team: targetTeam.name, department: targetTeam.department }
          : e
      )

      const nextTeams = prev.teams.map((t) => ({
        ...t,
        memberCount: nextEmployees.filter((e) => e.teamId === t.id || e.team === t.name).length,
      }))

      const nextUserAccess = prev.userAccess.map((u) =>
        u.employeeId === employeeId
          ? { ...u, team: targetTeam.name, department: targetTeam.department }
          : u
      )

      const audit = buildAuditEvent(prev.auditEvents, {
        title: `Team Assignment: ${targetEmp.name} → ${targetTeam.name}`,
        category: 'Employees & Teams',
        eventType: 'team_assignment',
        relatedEntity: {
          type: 'team',
          id: targetTeam.id,
          name: targetTeam.name,
          route: '/employees',
        },
        shortDescription: `Assigned ${targetEmp.name} (${targetEmp.id}) to ${targetTeam.name}.`,
        action: 'Team Roster Assignment',
        previousValue: `Team: ${targetEmp.team}`,
        newValue: `Team: ${targetTeam.name}`,
        severity: 'medium',
      })

      return {
        ...prev,
        employees: nextEmployees,
        teams: nextTeams,
        userAccess: nextUserAccess,
        auditEvents: [audit, ...prev.auditEvents],
      }
    })
  }, [])

  const removeTeamMember = useCallback((employeeId: string) => {
    setState((prev) => {
      const targetEmp = prev.employees.find((e) => e.id === employeeId)
      if (!targetEmp) return prev

      const nextEmployees = prev.employees.map((e) =>
        e.id === employeeId ? { ...e, teamId: 'TM-UNASSIGNED', team: 'Unassigned' } : e
      )

      const nextTeams = prev.teams.map((t) => ({
        ...t,
        memberCount: nextEmployees.filter((e) => e.teamId === t.id || e.team === t.name).length,
      }))

      const nextUserAccess = prev.userAccess.map((u) =>
        u.employeeId === employeeId ? { ...u, team: 'Unassigned' } : u
      )

      const audit = buildAuditEvent(prev.auditEvents, {
        title: `Team Member Unassigned: ${targetEmp.name}`,
        category: 'Employees & Teams',
        eventType: 'team_unassignment',
        relatedEntity: {
          type: 'employee',
          id: targetEmp.id,
          name: targetEmp.name,
          route: '/employees',
        },
        shortDescription: `Removed ${targetEmp.name} from ${targetEmp.team}.`,
        action: 'Team Roster Removal',
        previousValue: `Team: ${targetEmp.team}`,
        newValue: 'Team: Unassigned',
        severity: 'low',
      })

      return {
        ...prev,
        employees: nextEmployees,
        teams: nextTeams,
        userAccess: nextUserAccess,
        auditEvents: [audit, ...prev.auditEvents],
      }
    })
  }, [])

  const changeTeamLeader = useCallback((teamId: string, leaderId: string) => {
    setState((prev) => {
      const targetTeam = prev.teams.find((t) => t.id === teamId)
      const newLeader = prev.employees.find((e) => e.id === leaderId)
      if (!targetTeam || !newLeader) return prev

      const nextEmployees = prev.employees.map((e) =>
        e.id === leaderId ? { ...e, teamId: targetTeam.id, team: targetTeam.name } : e
      )

      const nextTeams = prev.teams.map((t) =>
        t.id === teamId
          ? {
              ...t,
              leaderId: newLeader.id,
              leaderName: newLeader.name,
              leaderRole: newLeader.jobTitle,
              memberCount: nextEmployees.filter((e) => e.teamId === t.id || e.team === t.name).length,
            }
          : t
      )

      const audit = buildAuditEvent(prev.auditEvents, {
        title: `Team Leader Changed: ${targetTeam.name}`,
        category: 'Employees & Teams',
        eventType: 'team_leader_changed',
        relatedEntity: {
          type: 'team',
          id: targetTeam.id,
          name: targetTeam.name,
          route: '/employees',
        },
        shortDescription: `Designated ${newLeader.name} as leader for ${targetTeam.name}.`,
        action: 'Team Leadership Update',
        previousValue: `Leader: ${targetTeam.leaderName}`,
        newValue: `Leader: ${newLeader.name}`,
        severity: 'medium',
      })

      return {
        ...prev,
        employees: nextEmployees,
        teams: nextTeams,
        auditEvents: [audit, ...prev.auditEvents],
      }
    })
  }, [])

  // ── ACCESS CONTROL ────────────────────────────────────────────────────────
  const saveRole = useCallback((role: RoleRecord) => {
    setState((prev) => {
      const isExisting = prev.roles.some((r) => r.id === role.id)
      const nextRoles = isExisting
        ? prev.roles.map((r) => (r.id === role.id ? role : r))
        : [...prev.roles, role]

      const nextUserAccess = prev.userAccess.map((u) =>
        u.roleId === role.id ? { ...u, roleName: role.name } : u
      )

      const audit = buildAuditEvent(prev.auditEvents, {
        title: `${isExisting ? 'Role Updated' : 'Custom Role Created'}: ${role.name}`,
        category: 'Access Control',
        eventType: isExisting ? 'role_updated' : 'role_created',
        relatedEntity: {
          type: 'role',
          id: role.id,
          name: role.name,
          route: '/access-control',
        },
        shortDescription: `${isExisting ? 'Updated' : 'Created'} role ${role.name} with ${role.permissions.length} permissions.`,
        action: isExisting ? 'RBAC Role Update' : 'RBAC Role Creation',
        severity: 'high',
      })

      return {
        ...prev,
        roles: nextRoles,
        userAccess: nextUserAccess,
        auditEvents: [audit, ...prev.auditEvents],
      }
    })
  }, [])

  const duplicateRole = useCallback((sourceRole: RoleRecord): RoleRecord => {
    const newId = `ROLE-COPY-${Date.now().toString().slice(-4)}`
    const duplicated: RoleRecord = {
      ...sourceRole,
      id: newId,
      name: `${sourceRole.name} (Copy)`,
      isSystem: false,
      accessLevel: 'Custom',
      status: 'active',
      permissions: [...sourceRole.permissions],
    }

    setState((prev) => {
      const audit = buildAuditEvent(prev.auditEvents, {
        title: `Role Duplicated: ${duplicated.name}`,
        category: 'Access Control',
        eventType: 'role_created',
        relatedEntity: {
          type: 'role',
          id: duplicated.id,
          name: duplicated.name,
          route: '/access-control',
        },
        shortDescription: `Duplicated ${sourceRole.name} into editable role ${duplicated.name}.`,
        action: 'RBAC Role Duplication',
        severity: 'medium',
      })
      return {
        ...prev,
        roles: [...prev.roles, duplicated],
        auditEvents: [audit, ...prev.auditEvents],
      }
    })

    return duplicated
  }, [])

  const deleteRole = useCallback((roleId: string) => {
    setState((prev) => {
      const target = prev.roles.find((r) => r.id === roleId)
      if (!target || target.isSystem) return prev

      const nextRoles = prev.roles.filter((r) => r.id !== roleId)
      const fallbackRole = nextRoles.find((r) => r.id === 'ROLE-EMPLOYEE') ?? nextRoles[0]
      const nextUserAccess = prev.userAccess.map((u) =>
        u.roleId === roleId && fallbackRole
          ? { ...u, roleId: fallbackRole.id, roleName: fallbackRole.name }
          : u
      )

      const audit = buildAuditEvent(prev.auditEvents, {
        title: `Custom Role Deleted: ${target.name}`,
        category: 'Access Control',
        eventType: 'role_deleted',
        relatedEntity: {
          type: 'role',
          id: target.id,
          name: target.name,
          route: '/access-control',
        },
        shortDescription: `Removed custom role ${target.name}.`,
        action: 'RBAC Role Deletion',
        severity: 'high',
      })

      return {
        ...prev,
        roles: nextRoles,
        userAccess: nextUserAccess,
        auditEvents: [audit, ...prev.auditEvents],
      }
    })
  }, [])

  const toggleRolePermission = useCallback((roleId: string, permissionKey: string) => {
    setState((prev) => {
      const targetRole = prev.roles.find((r) => r.id === roleId)
      if (!targetRole) return prev

      const has = targetRole.permissions.includes(permissionKey)
      const updatedPerms = has
        ? targetRole.permissions.filter((k) => k !== permissionKey)
        : [...targetRole.permissions, permissionKey]

      const audit = buildAuditEvent(prev.auditEvents, {
        title: `Permission ${has ? 'Revoked' : 'Granted'}: ${targetRole.name}`,
        category: 'Access Control',
        eventType: 'permission_updated',
        relatedEntity: {
          type: 'role',
          id: targetRole.id,
          name: targetRole.name,
          route: '/access-control',
        },
        shortDescription: `${has ? 'Revoked' : 'Granted'} [${permissionKey}] on ${targetRole.name}.`,
        action: 'Permission Matrix Update',
        previousValue: has ? `${permissionKey}: Granted` : `${permissionKey}: Denied`,
        newValue: has ? `${permissionKey}: Denied` : `${permissionKey}: Granted`,
        severity: 'medium',
      })

      return {
        ...prev,
        roles: prev.roles.map((r) => (r.id === roleId ? { ...r, permissions: updatedPerms } : r)),
        auditEvents: [audit, ...prev.auditEvents],
      }
    })
  }, [])

  const changeUserRole = useCallback((employeeId: string, newRoleId: string) => {
    setState((prev) => {
      const targetRole = prev.roles.find((r) => r.id === newRoleId)
      const targetUser = prev.userAccess.find((u) => u.employeeId === employeeId)
      if (!targetRole || !targetUser) return prev

      const nextUserAccess = prev.userAccess.map((u) =>
        u.employeeId === employeeId
          ? { ...u, roleId: targetRole.id, roleName: targetRole.name }
          : u
      )

      const roleToEmpRole: Record<string, EmployeeRecord['role']> = {
        'ROLE-ADMIN': 'Executive',
        'ROLE-EXEC': 'Executive',
        'ROLE-DEC-OWNER': 'Manager',
        'ROLE-TEAM-LEAD': 'Lead',
        'ROLE-EMPLOYEE': 'Associate',
        'ROLE-AUDITOR': 'Specialist',
      }
      const syncedEmpRole = roleToEmpRole[targetRole.id]
      const nextEmployees = syncedEmpRole
        ? prev.employees.map((e) => (e.id === employeeId ? { ...e, role: syncedEmpRole } : e))
        : prev.employees

      const audit = buildAuditEvent(prev.auditEvents, {
        title: `User Role Reassigned: ${targetUser.name}`,
        category: 'Access Control',
        eventType: 'role_changed',
        relatedEntity: {
          type: 'employee',
          id: targetUser.employeeId,
          name: targetUser.name,
          route: '/access-control',
        },
        shortDescription: `Changed ${targetUser.name}'s role from ${targetUser.roleName} to ${targetRole.name}.`,
        action: 'RBAC User Role Assignment',
        previousValue: `Role: ${targetUser.roleName}`,
        newValue: `Role: ${targetRole.name}`,
        severity: 'medium',
      })

      return {
        ...prev,
        userAccess: nextUserAccess,
        employees: nextEmployees,
        auditEvents: [audit, ...prev.auditEvents],
      }
    })
  }, [])

  const toggleUserAccessStatus = useCallback((employeeId: string) => {
    setState((prev) => {
      const targetUser = prev.userAccess.find((u) => u.employeeId === employeeId)
      if (!targetUser) return prev

      const nextStatus = targetUser.accountStatus === 'suspended' ? 'active' : 'suspended'
      const nextUserAccess = prev.userAccess.map((u) =>
        u.employeeId === employeeId ? { ...u, accountStatus: nextStatus as UserAccessRecord['accountStatus'] } : u
      )

      const audit = buildAuditEvent(prev.auditEvents, {
        title: `Account ${nextStatus === 'suspended' ? 'Suspended' : 'Reactivated'}: ${targetUser.name}`,
        category: 'Access Control',
        eventType: nextStatus === 'suspended' ? 'access_suspended' : 'access_reactivated',
        relatedEntity: {
          type: 'employee',
          id: targetUser.employeeId,
          name: targetUser.name,
          route: '/access-control',
        },
        shortDescription: `${nextStatus === 'suspended' ? 'Suspended' : 'Reactivated'} access for ${targetUser.name}.`,
        action: 'Account Access Status Toggle',
        previousValue: `Status: ${targetUser.accountStatus}`,
        newValue: `Status: ${nextStatus}`,
        outcome: nextStatus === 'suspended' ? 'warning' : 'success',
        severity: nextStatus === 'suspended' ? 'high' : 'medium',
      })

      return {
        ...prev,
        userAccess: nextUserAccess,
        auditEvents: [audit, ...prev.auditEvents],
      }
    })
  }, [])

  const savePolicy = useCallback((policy: AccessPolicyRecord) => {
    setState((prev) => {
      const isExisting = prev.policies.some((p) => p.id === policy.id)
      const nextPolicies = isExisting
        ? prev.policies.map((p) => (p.id === policy.id ? policy : p))
        : [...prev.policies, policy]

      const audit = buildAuditEvent(prev.auditEvents, {
        title: `Confidentiality Policy ${isExisting ? 'Updated' : 'Created'}: ${policy.name}`,
        category: 'Confidentiality',
        eventType: isExisting ? 'policy_updated' : 'policy_created',
        relatedEntity: {
          type: 'policy',
          id: policy.id,
          name: policy.name,
          route: '/access-control',
        },
        shortDescription: `${isExisting ? 'Updated' : 'Created'} ${policy.confidentialityLevel} policy for ${policy.resourceType}.`,
        action: 'Confidentiality Policy Update',
        severity: 'high',
      })

      return {
        ...prev,
        policies: nextPolicies,
        auditEvents: [audit, ...prev.auditEvents],
      }
    })
  }, [])

  const togglePolicyStatus = useCallback((policyId: string) => {
    setState((prev) => {
      const target = prev.policies.find((p) => p.id === policyId)
      if (!target) return prev

      const nextStatus = target.status === 'active' ? 'inactive' : 'active'
      const audit = buildAuditEvent(prev.auditEvents, {
        title: `Policy ${nextStatus === 'active' ? 'Activated' : 'Deactivated'}: ${target.name}`,
        category: 'Confidentiality',
        eventType: 'policy_updated',
        relatedEntity: {
          type: 'policy',
          id: target.id,
          name: target.name,
          route: '/access-control',
        },
        shortDescription: `Changed ${target.name} status from ${target.status} to ${nextStatus}.`,
        action: 'Policy Status Toggle',
        previousValue: `Status: ${target.status}`,
        newValue: `Status: ${nextStatus}`,
        severity: 'medium',
      })

      return {
        ...prev,
        policies: prev.policies.map((p) =>
          p.id === policyId ? { ...p, status: nextStatus as AccessPolicyRecord['status'] } : p
        ),
        auditEvents: [audit, ...prev.auditEvents],
      }
    })
  }, [])

  // ── RESET DEMO DATA ───────────────────────────────────────────────────────
  const resetDemoData = useCallback(() => {
    try {
      localStorage.removeItem(UNIFIED_STORE_KEY)
    } catch {
      // ignore
    }
    setState(getInitialState())
  }, [])

  return (
    <RippleStoreContext.Provider
      value={{
        ...state,
        createDecision,
        updateDecision,
        transitionDecisionStatus,
        markNotificationRead,
        markAllNotificationsRead,
        acknowledgeNotification,
        updateTaskStatus,
        saveEmployee,
        saveTeam,
        assignTeamMember,
        removeTeamMember,
        changeTeamLeader,
        saveRole,
        duplicateRole,
        deleteRole,
        toggleRolePermission,
        changeUserRole,
        toggleUserAccessStatus,
        savePolicy,
        togglePolicyStatus,
        resetDemoData,
      }}
    >
      {children}
    </RippleStoreContext.Provider>
  )
}

export function useRippleStore(): RippleStoreContextType {
  const ctx = useContext(RippleStoreContext)
  if (!ctx) throw new Error('useRippleStore must be used within RippleStoreProvider')
  return ctx
}
