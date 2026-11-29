import React, { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { useRippleSettings } from '@/context/settings'
import { useSession } from '@/state/user'
import { useRippleToast } from '@/context/toast'

const Settings: React.FC = () => {
  const { settings, updateAccount, updateAppearance, resetAllSettings } = useRippleSettings()
  const { user, byId, logout } = useSession()
  const toast = useRippleToast()
  const navigate = useNavigate()
  const [tab, setTab] = useState('Profile')
  const [confirmReset, setConfirmReset] = useState(false)
  const reset = () => { resetAllSettings(); setConfirmReset(false); toast.success('Preferences reset', 'Only local settings were reset.') }
  const signOut = () => { logout(); navigate('/login', { replace: true }) }

  return <div className="mx-auto max-w-[1100px] space-y-5 px-4 py-6 sm:px-6">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-semibold text-ws-900">Settings</h1><p className="mt-1 text-sm text-ws-500">Identity comes from the active session. Appearance and landing preferences stay local.</p></div><Button size="sm" variant="secondary" onClick={() => setConfirmReset(true)}>Reset All Defaults</Button></div>
    <div className="flex flex-wrap gap-2 border-b border-ws-200">{['Profile', 'Appearance', 'Workspace', 'Security'].map((name) => <button key={name} onClick={() => setTab(name)} className={`border-b-2 px-3 py-2 text-sm ${tab === name ? 'border-brand-600 font-semibold text-brand-700' : 'border-transparent text-ws-500'}`}>{name}</button>)}</div>
    {tab === 'Profile' && <section className="space-y-3 rounded-xl border border-ws-200 bg-white p-5"><h2 className="font-semibold">Read-only identity</h2><p>Employee ID: {user?.employee_id ?? '—'}</p><p>Team: {user?.team ?? '—'}</p><p>Role: {user?.role ?? '—'}</p><p>Clearance: {user?.clearance ?? '—'}</p><p>Manager: {user?.manager_id ? byId[user.manager_id]?.employee_id ?? user.manager_id : 'None returned'}</p><p className="text-xs text-ws-500">Identity fields are supplied by the employee directory and cannot be edited here.</p></section>}
    {tab === 'Appearance' && <section className="space-y-4 rounded-xl border border-ws-200 bg-white p-5"><h2 className="font-semibold">Appearance</h2><label className="block text-sm">Theme<select className="ml-3 h-9 rounded-lg border border-ws-200 px-3" value={settings.appearance.theme} onChange={(e) => updateAppearance({ theme: e.target.value as typeof settings.appearance.theme })}><option value="light">Light</option><option value="dark">Dark</option><option value="system">System</option></select></label><label className="block text-sm">Density<select className="ml-3 h-9 rounded-lg border border-ws-200 px-3" value={settings.appearance.density} onChange={(e) => updateAppearance({ density: e.target.value as typeof settings.appearance.density })}><option value="comfortable">Comfortable</option><option value="compact">Compact</option></select></label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.appearance.sidebarCollapsedDefault} onChange={(e) => updateAppearance({ sidebarCollapsedDefault: e.target.checked })} />Start with collapsed sidebar</label></section>}
    {tab === 'Workspace' && <section className="space-y-4 rounded-xl border border-ws-200 bg-white p-5"><h2 className="font-semibold">Workspace preferences</h2><label className="block text-sm">Default landing page<select className="ml-3 h-9 rounded-lg border border-ws-200 px-3" value={settings.account.defaultLandingPage} onChange={(e) => updateAccount({ defaultLandingPage: e.target.value })}><option value="/overview">Overview</option><option value="/my-tasks">My Tasks</option><option value="/decisions">Decisions</option></select></label><p className="text-xs text-ws-500">These preferences are saved in the local settings key only. No notification delivery, security or workspace policy controls are exposed because the backend has no API for them.</p></section>}
    {tab === 'Security' && <section className="space-y-3 rounded-xl border border-ws-200 bg-white p-5"><h2 className="font-semibold">Session security</h2><p>Authentication mode: auth-lite using the <code>X-User</code> header.</p><p>Current session: {user?.employee_id ?? 'Signed out'}</p><p className="text-sm text-ws-500">The server validates this employee ID and enforces clearance and action rules.</p><Button variant="danger" size="sm" onClick={signOut}>Sign out</Button></section>}
    <ConfirmDialog open={confirmReset} onClose={() => setConfirmReset(false)} onConfirm={reset} title="Reset local preferences?" message="This resets only ripple_settings_v1. It does not change backend data or the active employee session." confirmLabel="Reset preferences" danger />
  </div>
}

export default Settings
