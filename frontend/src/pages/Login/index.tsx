import React, { useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Search, Users } from 'lucide-react'
import { useSession } from '@/state/user'
import { ClearanceBadge, RoleBadge } from '@/components/ui'
import { ErrorBanner, SkeletonBlock } from '@/components/common'
import type { Employee } from '@/types'

const persona = (employees: Employee[]) => [
  employees.find((employee) => employee.clearance === 'Confidential' && employee.role === 'Manager'),
  employees.find((employee) => employee.clearance === 'Internal' && employee.role === 'Manager'),
  employees.find((employee) => employee.clearance === 'Internal' && ['Associate', 'Specialist'].includes(employee.role)),
].filter((employee): employee is Employee => Boolean(employee))

const Login: React.FC = () => {
  const { employees, login, loading, error } = useSession()
  const [query, setQuery] = useState('')
  const location = useLocation()
  const navigate = useNavigate()
  const groups = useMemo(() => {
    const matching = employees.filter((employee) =>
      `${employee.employee_id} ${employee.team} ${employee.role} ${employee.clearance}`.toLowerCase().includes(query.toLowerCase())
    )
    return Object.entries(matching.reduce<Record<string, Employee[]>>((byTeam, employee) => {
      ;(byTeam[employee.team] ??= []).push(employee)
      return byTeam
    }, {}))
  }, [employees, query])

  const chooseEmployee = (employee: Employee) => {
    login(employee.employee_id)
    const next = new URLSearchParams(location.search).get('next')
    navigate(next?.startsWith('/') && !next.startsWith('//') ? next : '/', { replace: true })
  }

  if (loading) return <main className="mx-auto max-w-3xl p-8 space-y-4"><SkeletonBlock height={42} /><SkeletonBlock height={56} /><SkeletonBlock height={240} /></main>

  return (
    <main className="mx-auto max-w-3xl px-5 py-12">
      <header className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-brand-600">RIPPLE Intelligence</p>
        <h1 className="mt-2 text-3xl font-semibold text-ws-900">Choose an employee</h1>
        <p className="mt-2 text-sm text-ws-500">Sign-in selects an employee; the server enforces what each person can see.</p>
      </header>

      {error && <ErrorBanner error={error} onRetry={() => window.location.reload()} className="mb-6" />}
      {!error && employees.length === 0 && <ErrorBanner error={`Could not load employees from ${import.meta.env.VITE_API_URL || 'http://localhost:8000'}. Retry, or set VITE_USE_MOCKS=1 for mock mode.`} onRetry={() => window.location.reload()} className="mb-6" />}

      {employees.length > 0 && <>
        <section className="mb-8">
          <h2 className="mb-3 text-sm font-semibold text-ws-800">Quick personas</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {persona(employees).map((employee) => (
              <button key={employee.employee_id} onClick={() => chooseEmployee(employee)} className="rounded-lg border border-ws-200 bg-white p-4 text-left hover:border-brand-400">
                <span className="block font-semibold text-ws-900">{employee.employee_id}</span>
                <span className="mt-1 block text-xs text-ws-500">{employee.team}</span>
                <span className="mt-3 flex flex-wrap gap-1.5"><RoleBadge role={employee.role} size="sm" /><ClearanceBadge clearance={employee.clearance} size="sm" /></span>
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-ws-200 bg-white p-5">
          <label className="mb-3 flex items-center gap-2 rounded-lg border border-ws-200 px-3 py-2.5">
            <Search size={16} className="text-ws-400" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search employees by ID, team, role, or clearance" className="w-full bg-transparent text-sm outline-none" />
          </label>
          <div className="max-h-[26rem] space-y-5 overflow-y-auto">
            {groups.map(([team, teamEmployees]) => <div key={team}>
              <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ws-500"><Users size={14} />{team}</h3>
              <div className="space-y-1">{teamEmployees.map((employee) => <button key={employee.employee_id} onClick={() => chooseEmployee(employee)} className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left hover:bg-ws-50">
                <span className="font-medium text-sm text-ws-800">{employee.employee_id}<span className="ml-2 text-xs font-normal text-ws-500">{employee.role}</span></span>
                <ClearanceBadge clearance={employee.clearance} size="sm" />
              </button>)}</div>
            </div>)}
            {groups.length === 0 && <p className="py-8 text-center text-sm text-ws-500">No employees match that search.</p>}
          </div>
        </section>
      </>}
    </main>
  )
}

export default Login
