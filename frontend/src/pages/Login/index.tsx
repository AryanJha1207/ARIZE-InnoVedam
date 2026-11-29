import React, { useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Eye, EyeOff, Lock, ShieldCheck, UserCheck, GitBranch, ArrowRight, Search, X } from 'lucide-react'
import { useSession } from '@/state/user'
import { ApiError } from '@/api/client'
import { Button } from '@/components/ui/Button'
import { ClearanceBadge, RoleBadge } from '@/components/ui'
import { ErrorBanner, SkeletonBlock } from '@/components/common'
import type { Employee } from '@/types'

const Login: React.FC = () => {
  const { employees, login, loginWithCredentials, loading, error } = useSession()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [remember, setRemember] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [directoryOpen, setDirectoryOpen] = useState(false)
  const [query, setQuery] = useState('')

  const location = useLocation()
  const navigate = useNavigate()

  const nextPath = useMemo(() => {
    const next = new URLSearchParams(location.search).get('next')
    return next?.startsWith('/') && !next.startsWith('//') ? next : '/'
  }, [location.search])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    const trimmed = identifier.trim()
    if (!trimmed) {
      setFormError('Enter your Employee ID (e.g. E030) or work email.')
      return
    }
    if (!password) {
      setFormError('Enter your workspace password.')
      return
    }

    setSubmitting(true)
    try {
      await loginWithCredentials(trimmed, password, remember)
      navigate(nextPath, { replace: true })
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message || 'Invalid credentials.')
      } else {
        setFormError('Unable to sign in. Check your connection and try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const chooseEmployee = (employee: Employee) => {
    login(employee.employee_id)
    setDirectoryOpen(false)
    navigate(nextPath, { replace: true })
  }

  const matchingEmployees = useMemo(() => {
    const q = query.trim().toLowerCase()
    return employees.filter((emp) =>
      `${emp.employee_id} ${emp.team} ${emp.role} ${emp.clearance}`.toLowerCase().includes(q)
    )
  }, [employees, query])

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-ws-50 p-6">
        <div className="w-full max-w-4xl grid md:grid-cols-2 gap-6">
          <SkeletonBlock height={420} />
          <SkeletonBlock height={420} />
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen grid lg:grid-cols-12 bg-ws-50">
      {/* Left: Brand & Governance Overview */}
      <section className="hidden lg:flex lg:col-span-6 flex-col justify-between bg-ws-900 text-white p-12 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-brand-700/30 via-transparent to-ws-950/80 pointer-events-none" />
        <div className="relative z-10">
          <div className="inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-medium tracking-wide text-brand-200">
            <GitBranch size={14} />
            RIPPLE Intelligence Platform
          </div>
          <h1 className="mt-8 text-4xl font-semibold tracking-tight leading-tight">
            Decision impact &amp; clearance-aware coordination.
          </h1>
          <p className="mt-4 text-base text-ws-300 max-w-md leading-relaxed">
            Trace downstream work dependencies, preview blast radius before approval, and enforce Internal vs. Confidential visibility across every team.
          </p>
        </div>

        <div className="relative z-10 space-y-4">
          <div className="flex items-start gap-3.5 rounded-xl border border-white/10 bg-white/5 p-4">
            <ShieldCheck size={20} className="text-brand-300 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-white">Server-Enforced Clearance</p>
              <p className="text-xs text-ws-300 mt-0.5">
                Every API response, graph node, and notification payload is filtered by your authenticated clearance level.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3.5 rounded-xl border border-white/10 bg-white/5 p-4">
            <UserCheck size={20} className="text-emerald-300 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-white">Draft-to-Approval Governance</p>
              <p className="text-xs text-ws-300 mt-0.5">
                Draft decisions remain isolated until explicitly approved by the decider or their manager.
              </p>
            </div>
          </div>
          <p className="text-xs text-ws-400 pt-2">
            Connected directory: {employees.length} active employees
          </p>
        </div>
      </section>

      {/* Right: Sign-In Form */}
      <section className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="lg:hidden mb-8">
            <p className="text-xs font-semibold uppercase tracking-widest text-brand-600">RIPPLE Intelligence</p>
            <h1 className="mt-1 text-2xl font-semibold text-ws-900">Sign in to your workspace</h1>
          </div>

          <div className="rounded-2xl border border-ws-200 bg-white p-8 shadow-sm">
            <div className="mb-6">
              <h2 className="text-xl font-semibold text-ws-900">Sign in</h2>
              <p className="mt-1 text-sm text-ws-500">
                Use your Employee ID or work email to access RIPPLE.
              </p>
            </div>

            {error && <ErrorBanner error={error} onRetry={() => window.location.reload()} className="mb-5" />}
            {!error && employees.length === 0 && (
              <ErrorBanner
                error={`Could not reach directory at ${import.meta.env.VITE_API_URL || 'http://localhost:8000'}.`}
                onRetry={() => window.location.reload()}
                className="mb-5"
              />
            )}

            {formError && (
              <div role="alert" className="mb-5 rounded-lg border border-danger-200 bg-danger-50 px-3.5 py-2.5 text-sm text-danger-800">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <label htmlFor="ripple-identifier" className="block text-sm font-medium text-ws-800 mb-1.5">
                  Employee ID or Work Email
                </label>
                <input
                  id="ripple-identifier"
                  type="text"
                  autoComplete="username"
                  autoFocus
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="e.g. E030 or e030@ripple.local"
                  className="h-10 w-full rounded-lg border border-ws-200 bg-white px-3.5 text-sm text-ws-900 placeholder:text-ws-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
              </div>

              <div>
                <label htmlFor="ripple-password" className="block text-sm font-medium text-ws-800 mb-1.5">
                  Workspace Password
                </label>
                <div className="relative">
                  <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ws-400" />
                  <input
                    id="ripple-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="h-10 w-full rounded-lg border border-ws-200 bg-white pl-10 pr-10 text-sm text-ws-900 placeholder:text-ws-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-ws-400 hover:text-ws-700"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-ws-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="h-4 w-4 rounded border-ws-300 text-brand-600 focus:ring-brand-500"
                  />
                  Keep me signed in
                </label>
                <span className="text-xs text-ws-400">
                  Demo passcode: <code className="rounded bg-ws-100 px-1.5 py-0.5 font-mono text-ws-700">ripple</code>
                </span>
              </div>

              <Button
                type="submit"
                className="w-full h-10 mt-2"
                loading={submitting}
                disabled={submitting || employees.length === 0}
                trailingIcon={<ArrowRight size={16} />}
              >
                Sign in to workspace
              </Button>
            </form>

            {employees.length > 0 && (
              <div className="mt-6 pt-5 border-t border-ws-100 flex items-center justify-between text-xs text-ws-500">
                <span>Evaluating clearance views?</span>
                <button
                  type="button"
                  onClick={() => setDirectoryOpen(true)}
                  className="font-medium text-brand-700 hover:text-brand-800 hover:underline"
                >
                  Open evaluator quick-switch
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Secondary Evaluator Quick-Switch Modal */}
      {directoryOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-2xl border border-ws-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-ws-100">
              <div>
                <h3 className="text-sm font-semibold text-ws-900">Evaluator Quick-Switch</h3>
                <p className="text-xs text-ws-500">Select an employee to preview their clearance &amp; role view.</p>
              </div>
              <button
                type="button"
                onClick={() => setDirectoryOpen(false)}
                aria-label="Close"
                className="p-1.5 rounded-lg text-ws-400 hover:bg-ws-100 hover:text-ws-700"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-4 border-b border-ws-100">
              <label className="flex items-center gap-2 rounded-lg border border-ws-200 px-3 py-2">
                <Search size={15} className="text-ws-400" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter by ID, team, role, or clearance..."
                  className="w-full bg-transparent text-sm outline-none"
                />
              </label>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-ws-100">
              {matchingEmployees.map((employee) => (
                <button
                  key={employee.employee_id}
                  type="button"
                  onClick={() => chooseEmployee(employee)}
                  className="flex w-full items-center justify-between px-5 py-3 text-left hover:bg-ws-50 transition-colors"
                >
                  <div>
                    <span className="text-sm font-semibold text-ws-900">{employee.employee_id}</span>
                    <span className="ml-2 text-xs text-ws-500">{employee.team}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <RoleBadge role={employee.role} size="sm" />
                    <ClearanceBadge clearance={employee.clearance} size="sm" />
                  </div>
                </button>
              ))}
              {matchingEmployees.length === 0 && (
                <p className="py-8 text-center text-sm text-ws-500">No matching employees.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  )
}

export default Login
