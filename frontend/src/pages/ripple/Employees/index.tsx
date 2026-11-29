import React, { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import useSWR from 'swr'
import { Download, Search, X } from 'lucide-react'
import { api } from '@/api/client'
import { useSession } from '@/state/user'
import type { Employee } from '@/types'
import { ClearanceBadge, RoleBadge } from '@/components/ui'
import { ErrorBanner, SkeletonBlock } from '@/components/common'

type Tab = 'employees' | 'teams' | 'org'
const csvCell = (value: string) => `"${value.replace(/"/g, '""')}"`

const Employees: React.FC = () => {
  const [params] = useSearchParams()
  const { user } = useSession()
  const [tab, setTab] = useState<Tab>('employees')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Employee | null>(null)
  const { data: employees = [], error, mutate, isLoading } = useSWR(user ? 'employees' : null, () => api.getEmployees())
  const { data: org } = useSWR(user ? ['org-summary', user.employee_id] : null, () => api.getOrgSummary())

  useEffect(() => {
    const empParam = params.get('emp')
    if (empParam && employees.length > 0) {
      const found = employees.find((e) => e.employee_id === empParam)
      if (found) setSelected(found)
    }
  }, [params, employees])
  const teams = useMemo(() => [...new Set(employees.map((employee) => employee.team))].sort(), [employees])
  const filtered = employees.filter((employee) => `${employee.employee_id} ${employee.team} ${employee.role} ${employee.clearance}`.toLowerCase().includes(query.toLowerCase()))
  const byManager = useMemo(() => employees.reduce<Record<string, Employee[]>>((groups, employee) => {
    const manager = employee.manager_id ?? 'No manager'
    ;(groups[manager] ??= []).push(employee)
    return groups
  }, {}), [employees])

  const exportCsv = () => {
    const rows = [['employee_id', 'team', 'role', 'clearance', 'manager_id'], ...filtered.map((employee) => [employee.employee_id, employee.team, employee.role, employee.clearance, employee.manager_id ?? ''])]
    const blob = new Blob([rows.map((row) => row.map(csvCell).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'ripple-employees.csv'; anchor.click(); URL.revokeObjectURL(url)
  }

  if (isLoading) return <div className="mx-auto max-w-[1440px] space-y-4 px-4 py-6 sm:px-6"><SkeletonBlock height={44} /><SkeletonBlock height={280} /></div>

  return <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-6 sm:px-6">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-widest text-brand-600">Directory</p><h1 className="mt-1 text-2xl font-semibold text-ws-900">Employees & Teams</h1><p className="mt-1 text-sm text-ws-500">{employees.length} employees · {teams.length} teams{org ? ` · ${org.work_items} work items` : ''}</p></div><div className="flex gap-2"><button disabled title="Managed by workbook import (Admin)" className="cursor-not-allowed rounded-md border border-ws-200 px-3 py-2 text-sm text-ws-400">Add employee</button><button onClick={exportCsv} className="flex items-center gap-2 rounded-md border border-ws-200 bg-white px-3 py-2 text-sm text-ws-700"><Download size={14} />Export CSV</button></div></header>
    {error && <ErrorBanner error={error} onRetry={() => void mutate()} />}
    <nav className="flex gap-1 border-b border-ws-200">{([['employees', 'Employees'], ['teams', 'Teams'], ['org', 'Org chart']] as const).map(([key, label]) => <button key={key} onClick={() => setTab(key)} className={`border-b-2 px-3 py-2 text-sm ${tab === key ? 'border-brand-600 font-semibold text-brand-700' : 'border-transparent text-ws-500'}`}>{label}</button>)}</nav>

    {tab === 'employees' && <>
      <label className="flex max-w-md items-center gap-2 rounded-md border border-ws-200 bg-white px-3 py-2"><Search size={15} className="text-ws-400" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search ID, team, role, clearance" className="w-full text-sm outline-none" /></label>
      <div className="overflow-x-auto rounded-xl border border-ws-200 bg-white"><table className="w-full text-left text-sm"><thead className="bg-ws-50 text-xs uppercase text-ws-500"><tr><th className="px-4 py-3">Employee</th><th className="px-4 py-3">Team</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Clearance</th><th className="px-4 py-3">Manager</th></tr></thead><tbody className="divide-y divide-ws-100">{filtered.map((employee) => <tr key={employee.employee_id} className="cursor-pointer hover:bg-ws-50" onClick={() => setSelected(employee)}><td className="px-4 py-3 font-medium text-brand-700">{employee.employee_id}</td><td className="px-4 py-3">{employee.team}</td><td className="px-4 py-3"><RoleBadge role={employee.role} size="sm" /></td><td className="px-4 py-3"><ClearanceBadge clearance={employee.clearance} size="sm" /></td><td className="px-4 py-3">{employee.manager_id ?? '—'}</td></tr>)}</tbody></table>{filtered.length === 0 && <p className="p-8 text-center text-sm text-ws-500">No employees match this search.</p>}</div>
    </>}

    {tab === 'teams' && <div className="grid gap-3 md:grid-cols-2">{teams.map((team) => { const members = employees.filter((employee) => employee.team === team); return <section key={team} className="rounded-xl border border-ws-200 bg-white p-4"><h2 className="font-semibold text-ws-900">{team}</h2><p className="mb-3 mt-1 text-xs text-ws-500">{members.length} members</p><div className="flex flex-wrap gap-2">{members.map((member) => <button key={member.employee_id} onClick={() => setSelected(member)} className="rounded-full bg-ws-100 px-2.5 py-1 text-xs text-ws-700">{member.employee_id}</button>)}</div></section>})}</div>}

    {tab === 'org' && <div className="space-y-4">{Object.entries(byManager).map(([managerId, reports]) => <section key={managerId} className="rounded-xl border border-ws-200 bg-white p-4"><h2 className="mb-3 text-sm font-semibold text-ws-800">{managerId === 'No manager' ? 'Leadership' : `Reports to ${managerId}`}</h2><div className="flex flex-wrap gap-2">{reports.map((employee) => <button key={employee.employee_id} onClick={() => setSelected(employee)} className="flex items-center gap-2 rounded-lg border border-ws-100 px-3 py-2 text-left hover:border-brand-300"><span className="text-sm font-medium">{employee.employee_id}</span><span className="text-xs text-ws-500">{employee.team} · {employee.role}</span></button>)}</div></section>)}</div>}

    {selected && <><div className="fixed inset-0 z-40 bg-black/20" onClick={() => setSelected(null)} /><aside className="fixed right-0 top-0 z-50 h-screen w-full max-w-md overflow-y-auto border-l border-ws-200 bg-white p-6 shadow-xl" aria-label="Employee profile"><div className="mb-6 flex items-start justify-between"><div><p className="text-xs font-semibold uppercase tracking-widest text-brand-600">Employee profile</p><h2 className="mt-1 text-2xl font-semibold">{selected.employee_id}</h2></div><button onClick={() => setSelected(null)} aria-label="Close profile"><X size={18} /></button></div><div className="space-y-4 text-sm"><div><p className="text-xs text-ws-500">Team</p><p className="font-medium">{selected.team}</p></div><div><p className="text-xs text-ws-500">Role</p><RoleBadge role={selected.role} /></div><div><p className="text-xs text-ws-500">Clearance</p><ClearanceBadge clearance={selected.clearance} /></div><div><p className="text-xs text-ws-500">Manager</p>{selected.manager_id ? <button onClick={() => setSelected(employees.find((employee) => employee.employee_id === selected.manager_id) ?? selected)} className="font-medium text-brand-600">{selected.manager_id}</button> : <p>—</p>}</div><div><p className="text-xs text-ws-500">Direct reports</p><div className="mt-1 flex flex-wrap gap-2">{employees.filter((employee) => employee.manager_id === selected.employee_id).map((employee) => <button key={employee.employee_id} onClick={() => setSelected(employee)} className="rounded bg-ws-100 px-2 py-1 text-xs">{employee.employee_id}</button>)}</div></div></div><p className="mt-8 rounded-md bg-ws-50 p-3 text-xs text-ws-500">Employee records are managed by workbook import (Admin).</p></aside></>}
  </div>
}

export default Employees
