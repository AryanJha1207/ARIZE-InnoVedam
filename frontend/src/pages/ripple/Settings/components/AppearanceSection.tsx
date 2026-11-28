import React from 'react'
import { Sun, Moon, Monitor, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { useRippleSettings, type ThemePreference, type DensityPreference } from '@/context/settings'
import { useLayout } from '@/context/layout'
import { useRippleToast } from '@/context/toast'

export const AppearanceSection: React.FC = () => {
  const { settings, updateAppearance } = useRippleSettings()
  const { setSidebarCollapsed } = useLayout()
  const { success } = useRippleToast()

  const { theme, density, sidebarCollapsedDefault } = settings.appearance

  const handleThemeSelect = (nextTheme: ThemePreference) => {
    updateAppearance({ theme: nextTheme })
    success('Theme Updated', `Switched interface appearance to ${nextTheme} mode.`)
  }

  const handleDensitySelect = (nextDensity: DensityPreference) => {
    updateAppearance({ density: nextDensity })
    success('Density Updated', `Interface spacing set to ${nextDensity}.`)
  }

  const handleSidebarToggle = (collapsed: boolean) => {
    updateAppearance({ sidebarCollapsedDefault: collapsed })
    setSidebarCollapsed(collapsed)
    success(
      'Sidebar Preference Saved',
      `Sidebar will default to ${collapsed ? 'collapsed' : 'expanded'}.`
    )
  }

  const themes: { id: ThemePreference; label: string; desc: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'light', label: 'Light Theme', desc: 'Clean high-contrast enterprise workspace', icon: Sun },
    { id: 'dark', label: 'Dark Theme', desc: 'Low-glare slate surface for extended review', icon: Moon },
    { id: 'system', label: 'System Preference', desc: 'Automatically match OS appearance', icon: Monitor },
  ]

  return (
    <div className="bg-white rounded-xl border border-ws-100 p-6 shadow-xs space-y-6">
      <div className="border-b border-ws-100 pb-4">
        <h2 className="text-lg font-semibold text-ws-900">Appearance</h2>
        <p className="text-xs text-ws-500 mt-0.5">
          Customize workspace theme, sidebar behavior, and visual density. Changes apply immediately and persist locally.
        </p>
      </div>

      {/* Theme Selection */}
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-ws-500 mb-3">
          Color Theme
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {themes.map((t) => {
            const Icon = t.icon
            const active = theme === t.id
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleThemeSelect(t.id)}
                className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                  active
                    ? 'border-brand-600 bg-brand-50/40 ring-2 ring-brand-500/20'
                    : 'border-ws-200 hover:border-ws-300 bg-ws-50/40'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <Icon className={`w-5 h-5 ${active ? 'text-brand-600' : 'text-ws-500'}`} />
                  {active && (
                    <span className="text-[10px] font-bold uppercase text-brand-700 bg-brand-100 px-2 py-0.5 rounded-full">
                      Active
                    </span>
                  )}
                </div>
                <p className="text-xs font-bold text-ws-900">{t.label}</p>
                <p className="text-[11px] text-ws-500 mt-0.5">{t.desc}</p>
              </button>
            )
          })}
        </div>
      </div>

      {/* Sidebar Preference */}
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-ws-500 mb-3">
          Navigation Sidebar State
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => handleSidebarToggle(false)}
            className={`p-3.5 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
              !sidebarCollapsedDefault
                ? 'border-brand-600 bg-brand-50/40 ring-2 ring-brand-500/20'
                : 'border-ws-200 hover:border-ws-300'
            }`}
          >
            <PanelLeftOpen className="w-5 h-5 text-brand-600 shrink-0" />
            <div>
              <p className="text-xs font-bold text-ws-900">Expanded Sidebar</p>
              <p className="text-[11px] text-ws-500">Show full navigation labels & profile card</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleSidebarToggle(true)}
            className={`p-3.5 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
              sidebarCollapsedDefault
                ? 'border-brand-600 bg-brand-50/40 ring-2 ring-brand-500/20'
                : 'border-ws-200 hover:border-ws-300'
            }`}
          >
            <PanelLeftClose className="w-5 h-5 text-brand-600 shrink-0" />
            <div>
              <p className="text-xs font-bold text-ws-900">Collapsed Sidebar</p>
              <p className="text-[11px] text-ws-500">Compact icon rail maximizing workspace width</p>
            </div>
          </button>
        </div>
      </div>

      {/* Interface Density */}
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-ws-500 mb-3">
          Interface Density
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(['comfortable', 'compact'] as DensityPreference[]).map((d) => {
            const active = density === d
            return (
              <button
                key={d}
                type="button"
                onClick={() => handleDensitySelect(d)}
                className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                  active
                    ? 'border-brand-600 bg-brand-50/40 ring-2 ring-brand-500/20'
                    : 'border-ws-200 hover:border-ws-300'
                }`}
              >
                <p className="text-xs font-bold text-ws-900 capitalize">{d}</p>
                <p className="text-[11px] text-ws-500 mt-0.5">
                  {d === 'comfortable'
                    ? 'Balanced enterprise spacing for readability'
                    : 'Tighter padding to view more rows at once'}
                </p>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
