import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'

export type ThemePreference = 'light' | 'dark' | 'system'
export type DensityPreference = 'comfortable' | 'compact'
export type NotificationFrequency = 'realtime' | 'hourly_digest' | 'daily_digest'
export type NotificationBehavior = 'notify_affected_only' | 'notify_team_leads' | 'broadcast_all'

export interface UserProfileSettings {
  id: string
  name: string
  email: string
  jobTitle: string
  department: string
  team: string
  phone: string
  role: string
  location: string
  initials: string
}

export interface AccountPreferences {
  language: string
  timezone: string
  dateFormat: 'DD MMM YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD'
  timeFormat: '12h' | '24h'
  defaultLandingPage: string
  tableDensity: DensityPreference
  defaultDateRange: '7d' | '30d' | '90d' | 'q1_2026'
}

export interface RippleNotificationPreferences {
  decisionUpdates: boolean
  approvalRequests: boolean
  taskAssignments: boolean
  impactAlerts: boolean
  reversalAlerts: boolean
  acknowledgementReminders: boolean
  criticalAlerts: boolean
  urgentNotifications: boolean
  emailSimulation: boolean
  frequency: NotificationFrequency
}

export interface AppearanceSettings {
  theme: ThemePreference
  density: DensityPreference
  sidebarCollapsedDefault: boolean
}

export interface WorkspaceSettings {
  name: string
  description: string
  organizationName: string
  defaultConfidentiality: 'Public' | 'Internal' | 'Confidential' | 'Restricted'
  dateFormat: string
  defaultNotificationBehavior: NotificationBehavior
}

export interface SecuritySettings {
  twoFactorEnabled: boolean
  sessionTimeoutMinutes: 15 | 30 | 60 | 120
  loginAlerts: boolean
  suspiciousAccessAlerts: boolean
  passwordLastChanged: string
}

export interface RippleSettingsState {
  profile: UserProfileSettings
  account: AccountPreferences
  notifications: RippleNotificationPreferences
  appearance: AppearanceSettings
  workspace: WorkspaceSettings
  security: SecuritySettings
}

export const SETTINGS_STORAGE_KEY = 'ripple_settings_v1'
export const NOTIF_PREFS_STORAGE_KEY = 'ripple_notification_prefs'

export function computeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'U'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export const DEFAULT_SETTINGS: RippleSettingsState = {
  profile: {
    id: 'E030',
    name: 'Alexandra Chen',
    email: 'alexandra.chen@ripple.enterprise',
    jobTitle: 'VP People & Culture',
    department: 'People & HR',
    team: 'People Operations & Culture',
    phone: '+1 (555) 567-8901',
    role: 'Executive',
    location: 'San Francisco, CA',
    initials: 'AC',
  },
  account: {
    language: 'English (US)',
    timezone: 'Asia/Kolkata (IST, UTC+05:30)',
    dateFormat: 'DD MMM YYYY',
    timeFormat: '12h',
    defaultLandingPage: '/overview',
    tableDensity: 'comfortable',
    defaultDateRange: '30d',
  },
  notifications: {
    decisionUpdates: true,
    approvalRequests: true,
    taskAssignments: true,
    impactAlerts: true,
    reversalAlerts: true,
    acknowledgementReminders: true,
    criticalAlerts: true,
    urgentNotifications: true,
    emailSimulation: true,
    frequency: 'realtime',
  },
  appearance: {
    theme: 'light',
    density: 'comfortable',
    sidebarCollapsedDefault: false,
  },
  workspace: {
    name: 'RIPPLE Enterprise',
    description: 'Enterprise Decision Intelligence & Downstream Impact Governance Workspace',
    organizationName: 'Arize InnoVedam Corp',
    defaultConfidentiality: 'Internal',
    dateFormat: 'YYYY-MM-DD',
    defaultNotificationBehavior: 'notify_affected_only',
  },
  security: {
    twoFactorEnabled: true,
    sessionTimeoutMinutes: 60,
    loginAlerts: true,
    suspiciousAccessAlerts: true,
    passwordLastChanged: '2026-01-05',
  },
}

function loadSettings(): RippleSettingsState {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY)
    if (!raw) return DEFAULT_SETTINGS
    const parsed = JSON.parse(raw) as Partial<RippleSettingsState>
    return {
      profile: { ...DEFAULT_SETTINGS.profile, ...parsed.profile },
      account: { ...DEFAULT_SETTINGS.account, ...parsed.account },
      notifications: { ...DEFAULT_SETTINGS.notifications, ...parsed.notifications },
      appearance: { ...DEFAULT_SETTINGS.appearance, ...parsed.appearance },
      workspace: { ...DEFAULT_SETTINGS.workspace, ...parsed.workspace },
      security: { ...DEFAULT_SETTINGS.security, ...parsed.security },
    }
  } catch {
    return DEFAULT_SETTINGS
  }
}

interface SettingsContextType {
  settings: RippleSettingsState
  updateProfile: (profile: Partial<UserProfileSettings>) => void
  updateAccount: (account: Partial<AccountPreferences>) => void
  updateNotifications: (notifications: Partial<RippleNotificationPreferences>) => void
  resetNotifications: () => void
  updateAppearance: (appearance: Partial<AppearanceSettings>) => void
  updateWorkspace: (workspace: Partial<WorkspaceSettings>) => void
  updateSecurity: (security: Partial<SecuritySettings>) => void
  resetAllSettings: () => void
}

const SettingsContext = createContext<SettingsContextType | null>(null)

export const RippleSettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<RippleSettingsState>(loadSettings)

  // Persist settings to localStorage and sync shared notification prefs key
  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings))
      localStorage.setItem(
        NOTIF_PREFS_STORAGE_KEY,
        JSON.stringify({
          decisionUpdates: settings.notifications.decisionUpdates,
          taskAssignments: settings.notifications.taskAssignments,
          approvalRequests: settings.notifications.approvalRequests,
          reversalAlerts: settings.notifications.reversalAlerts,
          urgentNotifications: settings.notifications.urgentNotifications,
        })
      )
    } catch {
      // ignore storage quota errors
    }
  }, [settings])

  // Apply theme and density attributes to documentElement
  useEffect(() => {
    const root = document.documentElement
    const applyTheme = () => {
      const resolved =
        settings.appearance.theme === 'system'
          ? window.matchMedia('(prefers-color-scheme: dark)').matches
            ? 'dark'
            : 'light'
          : settings.appearance.theme
      root.setAttribute('data-theme', resolved)
      root.classList.toggle('dark', resolved === 'dark')
    }
    applyTheme()
    root.setAttribute('data-density', settings.appearance.density)

    if (settings.appearance.theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)')
      mq.addEventListener('change', applyTheme)
      return () => mq.removeEventListener('change', applyTheme)
    }
  }, [settings.appearance.theme, settings.appearance.density])

  const updateProfile = useCallback((patch: Partial<UserProfileSettings>) => {
    setSettings((prev) => {
      const merged = { ...prev.profile, ...patch }
      if (patch.name !== undefined) {
        merged.initials = computeInitials(patch.name)
      }
      return { ...prev, profile: merged }
    })
  }, [])

  const updateAccount = useCallback((patch: Partial<AccountPreferences>) => {
    setSettings((prev) => ({ ...prev, account: { ...prev.account, ...patch } }))
  }, [])

  const updateNotifications = useCallback((patch: Partial<RippleNotificationPreferences>) => {
    setSettings((prev) => ({
      ...prev,
      notifications: { ...prev.notifications, ...patch },
    }))
  }, [])

  const resetNotifications = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      notifications: { ...DEFAULT_SETTINGS.notifications },
    }))
  }, [])

  const updateAppearance = useCallback((patch: Partial<AppearanceSettings>) => {
    setSettings((prev) => ({
      ...prev,
      appearance: { ...prev.appearance, ...patch },
    }))
  }, [])

  const updateWorkspace = useCallback((patch: Partial<WorkspaceSettings>) => {
    setSettings((prev) => ({
      ...prev,
      workspace: { ...prev.workspace, ...patch },
    }))
  }, [])

  const updateSecurity = useCallback((patch: Partial<SecuritySettings>) => {
    setSettings((prev) => ({
      ...prev,
      security: { ...prev.security, ...patch },
    }))
  }, [])

  const resetAllSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS)
  }, [])

  return (
    <SettingsContext.Provider
      value={{
        settings,
        updateProfile,
        updateAccount,
        updateNotifications,
        resetNotifications,
        updateAppearance,
        updateWorkspace,
        updateSecurity,
        resetAllSettings,
      }}
    >
      {children}
    </SettingsContext.Provider>
  )
}

export function useRippleSettings(): SettingsContextType {
  const ctx = useContext(SettingsContext)
  if (!ctx) throw new Error('useRippleSettings must be used within RippleSettingsProvider')
  return ctx
}
