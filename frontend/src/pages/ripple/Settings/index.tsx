/**
 * RIPPLE Settings — Enterprise Account, Workspace & Platform Configuration
 * -------------------------------------------------------------------------
 * Multi-section settings experience with persistent local preferences,
 * theme switching, and live sidebar/topbar profile synchronization.
 */

import React, { useState } from 'react'
import {
  User,
  Sliders,
  Bell,
  Palette,
  Building2,
  Shield,
  Info,
  RotateCcw,
} from 'lucide-react'
import { Button, ConfirmDialog } from '@/components/ui'
import { useRippleSettings } from '@/context/settings'
import { useRippleStore } from '@/context/rippleStore'
import { useRippleToast } from '@/context/toast'
import { MyProfileSection } from './components/MyProfileSection'
import { AccountPreferencesSection } from './components/AccountPreferencesSection'
import { NotificationPrefsSection } from './components/NotificationPrefsSection'
import { AppearanceSection } from './components/AppearanceSection'
import { WorkspaceSection } from './components/WorkspaceSection'
import { SecuritySection } from './components/SecuritySection'
import { AboutSection } from './components/AboutSection'

export type SettingsSectionId =
  | 'profile'
  | 'account'
  | 'notifications'
  | 'appearance'
  | 'workspace'
  | 'security'
  | 'about'

const SECTIONS: {
  id: SettingsSectionId
  label: string
  description: string
  icon: React.FC<{ className?: string }>
}[] = [
  { id: 'profile', label: 'My Profile', description: 'Identity & contact info', icon: User },
  { id: 'account', label: 'Account Preferences', description: 'Locale, dates & landing page', icon: Sliders },
  { id: 'notifications', label: 'Notifications', description: 'Alert categories & digest', icon: Bell },
  { id: 'appearance', label: 'Appearance', description: 'Theme, sidebar & density', icon: Palette },
  { id: 'workspace', label: 'Workspace', description: 'Organization & defaults', icon: Building2 },
  { id: 'security', label: 'Security', description: '2FA, sessions & password', icon: Shield },
  { id: 'about', label: 'About RIPPLE', description: 'Version & hackathon info', icon: Info },
]

const Settings: React.FC = () => {
  const { resetAllSettings } = useRippleSettings()
  const { resetDemoData } = useRippleStore()
  const { info } = useRippleToast()

  const [activeSection, setActiveSection] = useState<SettingsSectionId>('profile')
  const [confirmResetAll, setConfirmResetAll] = useState(false)

  const handleResetAll = () => {
    resetAllSettings()
    resetDemoData()
    setConfirmResetAll(false)
    info('All Settings Restored', 'All preferences, profile edits and demo data were reset to defaults.')
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold text-ws-900 tracking-tight">Settings</h1>
          <p className="mt-0.5 text-sm text-ws-500">
            Manage your personal profile, notification preferences, appearance, and workspace defaults.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          leadingIcon={<RotateCcw className="w-3.5 h-3.5" />}
          onClick={() => setConfirmResetAll(true)}
        >
          Reset All Defaults
        </Button>
      </div>

      {/* Main Split Layout: Left Navigation + Right Content */}
      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6 items-start">
        {/* Left Navigation */}
        <nav
          aria-label="Settings sections"
          className="bg-white rounded-xl border border-ws-100 p-2 shadow-xs flex lg:flex-col gap-1 overflow-x-auto"
        >
          {SECTIONS.map((sec) => {
            const Icon = sec.icon
            const isActive = activeSection === sec.id
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveSection(sec.id)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-brand-50 text-brand-700'
                    : 'text-ws-600 hover:bg-ws-50 hover:text-ws-900'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-brand-600' : 'text-ws-400'}`} />
                <div className="min-w-0">
                  <p className={`text-xs ${isActive ? 'font-bold' : 'font-semibold'}`}>
                    {sec.label}
                  </p>
                  <p className="text-[10px] text-ws-400 hidden lg:block truncate">
                    {sec.description}
                  </p>
                </div>
              </button>
            )
          })}
        </nav>

        {/* Right Content Area */}
        <div className="min-w-0">
          {activeSection === 'profile' && <MyProfileSection />}
          {activeSection === 'account' && <AccountPreferencesSection />}
          {activeSection === 'notifications' && <NotificationPrefsSection />}
          {activeSection === 'appearance' && <AppearanceSection />}
          {activeSection === 'workspace' && <WorkspaceSection />}
          {activeSection === 'security' && <SecuritySection />}
          {activeSection === 'about' && <AboutSection />}
        </div>
      </div>

      <ConfirmDialog
        open={confirmResetAll}
        onClose={() => setConfirmResetAll(false)}
        onConfirm={handleResetAll}
        title="Reset All Settings?"
        message="This will restore your profile, theme, notification preferences, and workspace settings to their initial demonstration defaults."
        confirmLabel="Reset All"
        danger
      />
    </div>
  )
}

export default Settings
