import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'

export type ThemePreference = 'light' | 'dark' | 'system'
export type DensityPreference = 'comfortable' | 'compact'

export interface AccountPreferences {
  defaultLandingPage: string
}

export interface AppearanceSettings {
  theme: ThemePreference
  density: DensityPreference
  sidebarCollapsedDefault: boolean
}

export interface RippleSettingsState {
  account: AccountPreferences
  appearance: AppearanceSettings
}

export const SETTINGS_STORAGE_KEY = 'ripple_settings_v1'

export const DEFAULT_SETTINGS: RippleSettingsState = {
  account: { defaultLandingPage: '/overview' },
  appearance: {
    theme: 'light',
    density: 'comfortable',
    sidebarCollapsedDefault: false,
  },
}

function loadSettings(): RippleSettingsState {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY)
    if (!raw) return DEFAULT_SETTINGS
    const parsed = JSON.parse(raw) as Partial<RippleSettingsState>
    return {
      account: { ...DEFAULT_SETTINGS.account, ...parsed.account },
      appearance: { ...DEFAULT_SETTINGS.appearance, ...parsed.appearance },
    }
  } catch {
    return DEFAULT_SETTINGS
  }
}

interface SettingsContextType {
  settings: RippleSettingsState
  updateAccount: (account: Partial<AccountPreferences>) => void
  updateAppearance: (appearance: Partial<AppearanceSettings>) => void
  resetAllSettings: () => void
}

const SettingsContext = createContext<SettingsContextType | null>(null)

export const RippleSettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<RippleSettingsState>(loadSettings)

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings))
    } catch {
      // Ignore storage quota or privacy-mode errors.
    }
  }, [settings])

  useEffect(() => {
    const root = document.documentElement
    const applyTheme = () => {
      const resolved = settings.appearance.theme === 'system'
        ? window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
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

  const updateAccount = useCallback((patch: Partial<AccountPreferences>) => {
    setSettings((previous) => ({ ...previous, account: { ...previous.account, ...patch } }))
  }, [])

  const updateAppearance = useCallback((patch: Partial<AppearanceSettings>) => {
    setSettings((previous) => ({ ...previous, appearance: { ...previous.appearance, ...patch } }))
  }, [])

  const resetAllSettings = useCallback(() => setSettings(DEFAULT_SETTINGS), [])

  return (
    <SettingsContext.Provider value={{ settings, updateAccount, updateAppearance, resetAllSettings }}>
      {children}
    </SettingsContext.Provider>
  )
}

export function useRippleSettings(): SettingsContextType {
  const context = useContext(SettingsContext)
  if (!context) throw new Error('useRippleSettings must be used within RippleSettingsProvider')
  return context
}
