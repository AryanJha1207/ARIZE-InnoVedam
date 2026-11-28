import React, { useState, useEffect } from 'react'
import { Check, RotateCcw, Bell, Mail } from 'lucide-react'
import { Button, ConfirmDialog } from '@/components/ui'
import { useRippleSettings, type RippleNotificationPreferences } from '@/context/settings'
import { useRippleToast } from '@/context/toast'

const TOGGLE_ITEMS: {
  key: keyof Omit<RippleNotificationPreferences, 'emailSimulation' | 'frequency' | 'urgentNotifications'>
  label: string
  description: string
}[] = [
  { key: 'decisionUpdates', label: 'Decision Updates', description: 'Notify when decisions you own or follow change status.' },
  { key: 'approvalRequests', label: 'Approval Requests', description: 'Alert when a decision charter requires your authorization.' },
  { key: 'taskAssignments', label: 'Task Assignments', description: 'Notify when new operational tasks are delegated to you.' },
  { key: 'impactAlerts', label: 'Impact Alerts', description: 'Alert when downstream ripple analysis affects your team.' },
  { key: 'reversalAlerts', label: 'Reversal Notifications', description: 'Immediate notice when an approved decision is reversed or recalled.' },
  { key: 'acknowledgementReminders', label: 'Acknowledgement Reminders', description: 'Periodic reminders for pending policy or decision acknowledgements.' },
  { key: 'criticalAlerts', label: 'Critical Alerts', description: 'High-priority escalation alerts for severe operational disruptions.' },
]

export const NotificationPrefsSection: React.FC = () => {
  const { settings, updateNotifications, resetNotifications } = useRippleSettings()
  const { success, info } = useRippleToast()

  const [form, setForm] = useState<RippleNotificationPreferences>(settings.notifications)
  const [confirmResetOpen, setConfirmResetOpen] = useState(false)

  useEffect(() => {
    setForm(settings.notifications)
  }, [settings.notifications])

  const handleToggle = (key: keyof RippleNotificationPreferences) => {
    setForm((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const handleSave = () => {
    updateNotifications({
      ...form,
      urgentNotifications: form.criticalAlerts,
    })
    success('Notification Preferences Saved', 'Synchronized with RIPPLE Notification Center.')
  }

  const handleReset = () => {
    resetNotifications()
    setConfirmResetOpen(false)
    info('Preferences Reset', 'Notification settings restored to platform defaults.')
  }

  return (
    <div className="bg-white rounded-xl border border-ws-100 p-6 shadow-xs space-y-6">
      <div className="border-b border-ws-100 pb-4">
        <h2 className="text-lg font-semibold text-ws-900">Notification Preferences</h2>
        <p className="text-xs text-ws-500 mt-0.5">
          Control which decision intelligence events trigger alerts. Synchronized with the Notifications module.
        </p>
      </div>

      {/* Category Toggles */}
      <div className="divide-y divide-ws-100 border border-ws-100 rounded-xl overflow-hidden">
        {TOGGLE_ITEMS.map((item) => {
          const enabled = Boolean(form[item.key])
          return (
            <div
              key={item.key}
              className="p-3.5 flex items-center justify-between gap-4 hover:bg-ws-50/50 transition-colors"
            >
              <div>
                <p className="text-xs font-semibold text-ws-900">{item.label}</p>
                <p className="text-[11px] text-ws-500 mt-0.5">{item.description}</p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                aria-label={item.label}
                onClick={() => handleToggle(item.key)}
                className={`w-9 h-5 rounded-full transition-colors relative shrink-0 cursor-pointer ${
                  enabled ? 'bg-brand-600' : 'bg-ws-300'
                }`}
              >
                <span
                  className={`w-3.5 h-3.5 rounded-full bg-white absolute top-0.75 transition-all ${
                    enabled ? 'right-1' : 'left-1'
                  }`}
                />
              </button>
            </div>
          )
        })}
      </div>

      {/* Delivery Channels & Frequency */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
        <div className="p-4 rounded-xl bg-ws-50 border border-ws-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Mail className="w-4 h-4 text-brand-600" />
            <div>
              <p className="text-xs font-semibold text-ws-900">Email Delivery (Simulation)</p>
              <p className="text-[11px] text-ws-500">Simulate email digest dispatch</p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={form.emailSimulation}
            aria-label="Email notification simulation"
            onClick={() => handleToggle('emailSimulation')}
            className={`w-9 h-5 rounded-full transition-colors relative shrink-0 cursor-pointer ${
              form.emailSimulation ? 'bg-brand-600' : 'bg-ws-300'
            }`}
          >
            <span
              className={`w-3.5 h-3.5 rounded-full bg-white absolute top-0.75 transition-all ${
                form.emailSimulation ? 'right-1' : 'left-1'
              }`}
            />
          </button>
        </div>

        <div className="p-4 rounded-xl bg-ws-50 border border-ws-100">
          <label className="flex items-center gap-1.5 text-xs font-semibold text-ws-800 mb-1.5">
            <Bell className="w-3.5 h-3.5 text-brand-600" />
            Notification Frequency
          </label>
          <select
            value={form.frequency}
            onChange={(e) =>
              setForm({
                ...form,
                frequency: e.target.value as RippleNotificationPreferences['frequency'],
              })
            }
            className="w-full h-8 px-2.5 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-800"
          >
            <option value="realtime">Real-time (Immediate)</option>
            <option value="hourly_digest">Hourly Summary Digest</option>
            <option value="daily_digest">Daily Morning Digest</option>
          </select>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-between pt-4 border-t border-ws-100">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          leadingIcon={<RotateCcw className="w-3.5 h-3.5" />}
          onClick={() => setConfirmResetOpen(true)}
        >
          Reset to Default
        </Button>

        <Button
          type="button"
          variant="primary"
          size="sm"
          leadingIcon={<Check className="w-3.5 h-3.5" />}
          onClick={handleSave}
        >
          Save Preferences
        </Button>
      </div>

      <ConfirmDialog
        open={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        onConfirm={handleReset}
        title="Reset Notification Preferences?"
        message="This will restore all notification categories and delivery frequencies back to their default enabled state."
        confirmLabel="Reset Defaults"
      />
    </div>
  )
}
