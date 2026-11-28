import React, { useState, useEffect } from 'react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import type { NotificationPreferences } from '../data'

interface PreferencesModalProps {
  open: boolean
  preferences: NotificationPreferences
  onClose: () => void
  onSave: (next: NotificationPreferences) => void
}

const PREF_ITEMS: {
  key: keyof NotificationPreferences
  label: string
  description: string
}[] = [
  {
    key: 'decisionUpdates',
    label: 'Decision Updates',
    description: 'Receive alerts when decisions affecting your teams are approved or updated.',
  },
  {
    key: 'taskAssignments',
    label: 'Task Assignments',
    description: 'Get notified when downstream operational tasks are assigned to you.',
  },
  {
    key: 'approvalRequests',
    label: 'Approval Requests',
    description: 'Receive notifications when a decision requires your executive review.',
  },
  {
    key: 'reversalAlerts',
    label: 'Reversal Alerts',
    description: 'Immediate alerts when an approved decision is reversed or rolled back.',
  },
  {
    key: 'urgentNotifications',
    label: 'Urgent Notifications',
    description: 'Highlight critical and urgent priority notifications in your feed.',
  },
]

export const PreferencesModal: React.FC<PreferencesModalProps> = ({
  open,
  preferences,
  onClose,
  onSave,
}) => {
  const [draft, setDraft] = useState<NotificationPreferences>(preferences)

  useEffect(() => {
    if (open) setDraft(preferences)
  }, [open, preferences])

  const toggle = (key: keyof NotificationPreferences) => {
    setDraft((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Notification Preferences"
      size="md"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              onSave(draft)
              onClose()
            }}
          >
            Save Preferences
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <p className="text-xs text-ws-500">
          Configure demonstration notification preferences stored locally in your browser.
        </p>

        <div className="divide-y divide-ws-100 border border-ws-200 rounded-xl overflow-hidden">
          {PREF_ITEMS.map((item) => {
            const enabled = draft[item.key]
            return (
              <div
                key={item.key}
                className="flex items-center justify-between gap-4 px-4 py-3 bg-white"
              >
                <div>
                  <div className="text-sm font-medium text-ws-900">{item.label}</div>
                  <div className="text-xs text-ws-500 mt-0.5">{item.description}</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label={item.label}
                  onClick={() => toggle(item.key)}
                  className={cn(
                    'relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors cursor-pointer',
                    enabled ? 'bg-brand-600' : 'bg-ws-300'
                  )}
                >
                  <span
                    className={cn(
                      'inline-block h-4 w-4 rounded-full bg-white shadow transition-transform',
                      enabled ? 'translate-x-4' : 'translate-x-0'
                    )}
                  />
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </Modal>
  )
}
