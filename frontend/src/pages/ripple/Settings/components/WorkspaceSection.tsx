import React, { useState, useEffect } from 'react'
import { Check, Building } from 'lucide-react'
import { Button, Input } from '@/components/ui'
import { useRippleSettings, type WorkspaceSettings, type NotificationBehavior } from '@/context/settings'
import { useRippleToast } from '@/context/toast'

export const WorkspaceSection: React.FC = () => {
  const { settings, updateWorkspace } = useRippleSettings()
  const { success } = useRippleToast()

  const [form, setForm] = useState<WorkspaceSettings>(settings.workspace)
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    setForm(settings.workspace)
  }, [settings.workspace])

  const validate = () => {
    const errs: Record<string, string> = {}
    if (!form.name.trim()) errs.name = 'Workspace name is required'
    if (!form.organizationName.trim()) errs.organizationName = 'Organization name is required'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    updateWorkspace({
      ...form,
      name: form.name.trim(),
      organizationName: form.organizationName.trim(),
      description: form.description.trim(),
    })
    success('Workspace Settings Saved', `${form.name} configuration has been updated.`)
  }

  return (
    <form onSubmit={handleSave} className="bg-white rounded-xl border border-ws-100 p-6 shadow-xs space-y-6">
      <div className="border-b border-ws-100 pb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ws-900">Workspace Settings</h2>
          <p className="text-xs text-ws-500 mt-0.5">
            Configure organization-wide defaults, confidentiality baseline, and notification propagation rules.
          </p>
        </div>
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 border border-brand-200 shrink-0">
          <Building className="w-3 h-3" /> Demo Tenant
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <Input
          label="Workspace Name *"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          error={errors.name}
        />
        <Input
          label="Organization Name *"
          value={form.organizationName}
          onChange={(e) => setForm({ ...form, organizationName: e.target.value })}
          error={errors.organizationName}
        />
      </div>

      <div className="text-xs">
        <label className="block font-semibold text-ws-700 mb-1.5">Workspace Description</label>
        <textarea
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          rows={2}
          className="w-full p-2.5 rounded-lg border border-ws-200 bg-white text-xs text-ws-800 resize-none focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
        <div>
          <label className="block font-semibold text-ws-700 mb-1.5">
            Default Confidentiality Level
          </label>
          <select
            value={form.defaultConfidentiality}
            onChange={(e) =>
              setForm({
                ...form,
                defaultConfidentiality: e.target.value as WorkspaceSettings['defaultConfidentiality'],
              })
            }
            className="w-full h-9 px-3 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-800"
          >
            <option value="Public">Public</option>
            <option value="Internal">Internal (Recommended)</option>
            <option value="Confidential">Confidential</option>
            <option value="Restricted">Restricted</option>
          </select>
        </div>

        <div>
          <label className="block font-semibold text-ws-700 mb-1.5">Workspace Date Format</label>
          <select
            value={form.dateFormat}
            onChange={(e) => setForm({ ...form, dateFormat: e.target.value })}
            className="w-full h-9 px-3 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-800"
          >
            <option value="YYYY-MM-DD">YYYY-MM-DD (ISO)</option>
            <option value="DD MMM YYYY">DD MMM YYYY</option>
            <option value="MM/DD/YYYY">MM/DD/YYYY</option>
          </select>
        </div>

        <div>
          <label className="block font-semibold text-ws-700 mb-1.5">
            Default Notification Behavior
          </label>
          <select
            value={form.defaultNotificationBehavior}
            onChange={(e) =>
              setForm({
                ...form,
                defaultNotificationBehavior: e.target.value as NotificationBehavior,
              })
            }
            className="w-full h-9 px-3 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-800"
          >
            <option value="notify_affected_only">Notify Affected Stakeholders Only</option>
            <option value="notify_team_leads">Notify Team Leads & Affected</option>
            <option value="broadcast_all">Broadcast to Entire Department</option>
          </select>
        </div>
      </div>

      <div className="flex items-center justify-end pt-4 border-t border-ws-100">
        <Button type="submit" variant="primary" size="sm" leadingIcon={<Check className="w-3.5 h-3.5" />}>
          Save Workspace Settings
        </Button>
      </div>
    </form>
  )
}
