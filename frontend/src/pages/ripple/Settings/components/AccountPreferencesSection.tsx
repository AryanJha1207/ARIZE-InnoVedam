import React, { useState, useEffect } from 'react'
import { Check } from 'lucide-react'
import { Button } from '@/components/ui'
import { useRippleSettings, type AccountPreferences } from '@/context/settings'
import { useRippleToast } from '@/context/toast'

export const AccountPreferencesSection: React.FC = () => {
  const { settings, updateAccount } = useRippleSettings()
  const { success } = useRippleToast()

  const [form, setForm] = useState<AccountPreferences>(settings.account)

  useEffect(() => {
    setForm(settings.account)
  }, [settings.account])

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    updateAccount(form)
    success('Account Preferences Saved', 'Regional formatting and default workspace routing updated.')
  }

  return (
    <form onSubmit={handleSave} className="bg-white rounded-xl border border-ws-100 p-6 shadow-xs space-y-6">
      <div className="border-b border-ws-100 pb-4">
        <h2 className="text-lg font-semibold text-ws-900">Account Preferences</h2>
        <p className="text-xs text-ws-500 mt-0.5">
          Configure regional localization, date formatting, and your default RIPPLE landing route.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div>
          <label className="block font-semibold text-ws-700 mb-1.5">Preferred Language</label>
          <select
            value={form.language}
            onChange={(e) => setForm({ ...form, language: e.target.value })}
            className="w-full h-9 px-3 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-800"
          >
            <option value="English (US)">English (US)</option>
            <option value="English (UK)">English (UK)</option>
            <option value="English (IN)">English (India)</option>
          </select>
        </div>

        <div>
          <label className="block font-semibold text-ws-700 mb-1.5">Time Zone</label>
          <select
            value={form.timezone}
            onChange={(e) => setForm({ ...form, timezone: e.target.value })}
            className="w-full h-9 px-3 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-800"
          >
            <option value="Asia/Kolkata (IST, UTC+05:30)">Asia/Kolkata (IST, UTC+05:30)</option>
            <option value="America/Los_Angeles (PST, UTC-08:00)">America/Los_Angeles (PST)</option>
            <option value="America/New_York (EST, UTC-05:00)">America/New_York (EST)</option>
            <option value="Europe/London (GMT, UTC+00:00)">Europe/London (GMT)</option>
            <option value="UTC">Coordinated Universal Time (UTC)</option>
          </select>
        </div>

        <div>
          <label className="block font-semibold text-ws-700 mb-1.5">Date Format</label>
          <select
            value={form.dateFormat}
            onChange={(e) => setForm({ ...form, dateFormat: e.target.value as AccountPreferences['dateFormat'] })}
            className="w-full h-9 px-3 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-800"
          >
            <option value="DD MMM YYYY">DD MMM YYYY (e.g. 29 Nov 2026)</option>
            <option value="MM/DD/YYYY">MM/DD/YYYY (e.g. 11/29/2026)</option>
            <option value="YYYY-MM-DD">YYYY-MM-DD (ISO 8601)</option>
          </select>
        </div>

        <div>
          <label className="block font-semibold text-ws-700 mb-1.5">Time Format</label>
          <select
            value={form.timeFormat}
            onChange={(e) => setForm({ ...form, timeFormat: e.target.value as '12h' | '24h' })}
            className="w-full h-9 px-3 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-800"
          >
            <option value="12h">12-hour (02:30 PM)</option>
            <option value="24h">24-hour (14:30)</option>
          </select>
        </div>

        <div>
          <label className="block font-semibold text-ws-700 mb-1.5">Default Landing Page</label>
          <select
            value={form.defaultLandingPage}
            onChange={(e) => setForm({ ...form, defaultLandingPage: e.target.value })}
            className="w-full h-9 px-3 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-800"
          >
            <option value="/overview">Executive Overview (/overview)</option>
            <option value="/decisions">Decisions Management (/decisions)</option>
            <option value="/impact-explorer">Impact Explorer (/impact-explorer)</option>
            <option value="/notifications">Notification Center (/notifications)</option>
            <option value="/my-tasks">My Tasks (/my-tasks)</option>
          </select>
        </div>

        <div>
          <label className="block font-semibold text-ws-700 mb-1.5">Default Dashboard Date Range</label>
          <select
            value={form.defaultDateRange}
            onChange={(e) => setForm({ ...form, defaultDateRange: e.target.value as AccountPreferences['defaultDateRange'] })}
            className="w-full h-9 px-3 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-800"
          >
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
            <option value="q1_2026">Q1 2026</option>
          </select>
        </div>

        <div>
          <label className="block font-semibold text-ws-700 mb-1.5">Table Density</label>
          <select
            value={form.tableDensity}
            onChange={(e) => setForm({ ...form, tableDensity: e.target.value as 'comfortable' | 'compact' })}
            className="w-full h-9 px-3 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-800"
          >
            <option value="comfortable">Comfortable (Standard spacing)</option>
            <option value="compact">Compact (High information density)</option>
          </select>
        </div>
      </div>

      <div className="flex items-center justify-end pt-4 border-t border-ws-100">
        <Button type="submit" variant="primary" size="sm" leadingIcon={<Check className="w-3.5 h-3.5" />}>
          Save Preferences
        </Button>
      </div>
    </form>
  )
}
