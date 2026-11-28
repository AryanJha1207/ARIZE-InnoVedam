import React, { useState } from 'react'
import { Shield, KeyRound, Laptop, Clock, AlertTriangle, Check } from 'lucide-react'
import { Button, Input } from '@/components/ui'
import { useRippleSettings, type SecuritySettings } from '@/context/settings'
import { useRippleToast } from '@/context/toast'

export const SecuritySection: React.FC = () => {
  const { settings, updateSecurity } = useRippleSettings()
  const { success, info } = useRippleToast()
  const sec = settings.security

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [pwError, setPwError] = useState('')

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPwError('All password fields are required.')
      return
    }
    if (newPassword.length < 8) {
      setPwError('New password must be at least 8 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPwError('New password and confirmation do not match.')
      return
    }
    setPwError('')
    updateSecurity({ passwordLastChanged: new Date().toISOString().slice(0, 10) })
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    success('Password Updated (Simulation)', 'Simulated password change recorded in local state.')
  }

  return (
    <div className="space-y-5">
      {/* Simulation Disclaimer */}
      <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold">Frontend Security Simulation</span> — Password changes, 2FA toggles, and session indicators are local UI demonstrations only. No server-side authentication is enforced.
        </div>
      </div>

      {/* Security Overview & Controls */}
      <div className="bg-white rounded-xl border border-ws-100 p-6 shadow-xs space-y-6">
        <div className="border-b border-ws-100 pb-4">
          <h2 className="text-lg font-semibold text-ws-900">Security Settings</h2>
          <p className="text-xs text-ws-500 mt-0.5">
            Review session activity, two-factor authentication preferences, and security alerts.
          </p>
        </div>

        {/* Status Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-ws-50 border border-ws-100">
            <p className="text-[10px] uppercase font-semibold text-ws-400">2FA Status</p>
            <p className={`font-bold mt-1 ${sec.twoFactorEnabled ? 'text-green-700' : 'text-amber-700'}`}>
              {sec.twoFactorEnabled ? 'Enabled (Authenticator)' : 'Disabled'}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-ws-50 border border-ws-100">
            <p className="text-[10px] uppercase font-semibold text-ws-400">Last Password Update</p>
            <p className="font-bold text-ws-900 mt-1">{sec.passwordLastChanged}</p>
          </div>
          <div className="p-3.5 rounded-xl bg-ws-50 border border-ws-100">
            <p className="text-[10px] uppercase font-semibold text-ws-400">Last Login (Demo)</p>
            <p className="font-bold text-ws-900 mt-1">Today · macOS Chrome</p>
          </div>
        </div>

        {/* Toggles & Session Timeout */}
        <div className="divide-y divide-ws-100 border border-ws-100 rounded-xl overflow-hidden text-xs">
          <div className="p-3.5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Shield className="w-4 h-4 text-brand-600 shrink-0" />
              <div>
                <p className="font-semibold text-ws-900">Two-Factor Authentication (2FA)</p>
                <p className="text-[11px] text-ws-500">Require simulated verification code on sensitive actions</p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={sec.twoFactorEnabled}
              aria-label="Two-factor authentication"
              onClick={() => {
                const next = !sec.twoFactorEnabled
                updateSecurity({ twoFactorEnabled: next })
                info('2FA Preference Updated', `Two-factor preference set to ${next ? 'enabled' : 'disabled'}.`)
              }}
              className={`w-9 h-5 rounded-full transition-colors relative shrink-0 cursor-pointer ${
                sec.twoFactorEnabled ? 'bg-brand-600' : 'bg-ws-300'
              }`}
            >
              <span
                className={`w-3.5 h-3.5 rounded-full bg-white absolute top-0.75 transition-all ${
                  sec.twoFactorEnabled ? 'right-1' : 'left-1'
                }`}
              />
            </button>
          </div>

          <div className="p-3.5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Clock className="w-4 h-4 text-brand-600 shrink-0" />
              <div>
                <p className="font-semibold text-ws-900">Session Timeout</p>
                <p className="text-[11px] text-ws-500">Inactivity duration before simulated session lock</p>
              </div>
            </div>
            <select
              aria-label="Session timeout"
              value={sec.sessionTimeoutMinutes}
              onChange={(e) => {
                updateSecurity({
                  sessionTimeoutMinutes: Number(e.target.value) as SecuritySettings['sessionTimeoutMinutes'],
                })
                success('Session Timeout Updated', `Timeout set to ${e.target.value} minutes.`)
              }}
              className="h-8 px-2.5 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-800"
            >
              <option value={15}>15 minutes</option>
              <option value={30}>30 minutes</option>
              <option value={60}>60 minutes</option>
              <option value={120}>2 hours</option>
            </select>
          </div>

          <div className="p-3.5 flex items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-ws-900">Login & Suspicious Access Alerts</p>
              <p className="text-[11px] text-ws-500">Notify immediately on unrecognized device logins or clearance violations</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={sec.suspiciousAccessAlerts}
              aria-label="Security alerts"
              onClick={() => updateSecurity({ suspiciousAccessAlerts: !sec.suspiciousAccessAlerts })}
              className={`w-9 h-5 rounded-full transition-colors relative shrink-0 cursor-pointer ${
                sec.suspiciousAccessAlerts ? 'bg-brand-600' : 'bg-ws-300'
              }`}
            >
              <span
                className={`w-3.5 h-3.5 rounded-full bg-white absolute top-0.75 transition-all ${
                  sec.suspiciousAccessAlerts ? 'right-1' : 'left-1'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Active Session Demo */}
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-ws-500 mb-2.5">
            Active Sessions (Demonstration)
          </h3>
          <div className="p-3.5 rounded-xl border border-ws-100 bg-ws-50 flex items-center justify-between text-xs">
            <div className="flex items-center gap-3">
              <Laptop className="w-5 h-5 text-brand-600 shrink-0" />
              <div>
                <p className="font-semibold text-ws-900">Current Browser Session · macOS (Chrome)</p>
                <p className="text-[11px] text-ws-500">IP: 10.0.1.15 (Demo) · Active right now</p>
              </div>
            </div>
            <span className="text-[10px] font-bold text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded-full">
              Current
            </span>
          </div>
        </div>

        {/* Password Change Form (Simulated) */}
        <form onSubmit={handlePasswordSubmit} className="pt-4 border-t border-ws-100 space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-ws-500" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-ws-600">
              Change Password (Simulation)
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              type="password"
              label="Current Password"
              placeholder="••••••••"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
            <Input
              type="password"
              label="New Password"
              placeholder="Min 8 characters"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <Input
              type="password"
              label="Confirm Password"
              placeholder="Repeat new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>

          {pwError && <p className="text-xs text-red-600 font-medium">{pwError}</p>}

          <div className="flex justify-end">
            <Button type="submit" variant="secondary" size="sm" leadingIcon={<Check className="w-3.5 h-3.5" />}>
              Update Password
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
