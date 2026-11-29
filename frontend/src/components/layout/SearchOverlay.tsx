import React, { useMemo, useState, useEffect, useRef } from 'react'
import { Search, X, ArrowRight, FileText, Users, Network } from 'lucide-react'
import { useNavigate } from 'react-router'
import useSWR from 'swr'
import { useLayout } from '@/context/layout'
import { useSession } from '@/state/user'
import { api } from '@/api/client'
import { Redacted } from '@/components/ui'
import { cn } from '@/lib/cn'

type SearchResult = { id: string; title: React.ReactNode; searchable: string; type: 'page' | 'decision' | 'employee' | 'program'; href: string }
const staticResults: SearchResult[] = [
  { id: 'overview', title: 'Overview', searchable: 'overview dashboard', type: 'page', href: '/overview' },
  { id: 'decisions', title: 'Decisions', searchable: 'decisions', type: 'page', href: '/decisions' },
  { id: 'tasks', title: 'My Tasks', searchable: 'tasks actions', type: 'page', href: '/my-tasks' },
  { id: 'notifications', title: 'Notifications', searchable: 'notifications inbox', type: 'page', href: '/notifications' },
  { id: 'audit', title: 'Audit History', searchable: 'audit history', type: 'page', href: '/audit-history' },
  { id: 'employees', title: 'Employees & Teams', searchable: 'employees teams directory', type: 'page', href: '/employees' },
  { id: 'impact', title: 'Impact Explorer', searchable: 'impact explorer', type: 'page', href: '/impact-explorer' },
]
const typeIcon = { page: FileText, decision: FileText, employee: Users, program: Network }

export const SearchOverlay: React.FC = () => {
  const { searchOpen, setSearchOpen } = useLayout()
  const { user } = useSession()
  const [query, setQuery] = useState('')
  const [focused, setFocused] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  const { data: decisions = [] } = useSWR(searchOpen && user ? ['search-decisions', user.employee_id] : null, () => api.listDecisions())
  const { data: employees = [] } = useSWR(searchOpen ? 'search-employees' : null, () => api.getEmployees())
  const { data: org } = useSWR(searchOpen && user ? ['search-org', user.employee_id] : null, () => api.getOrgSummary())

  const results = useMemo<SearchResult[]>(() => {
    const dynamic: SearchResult[] = [
      ...decisions.map((decision) => ({
        id: decision.decision_id,
        title: decision.text === 'Confidential decision' ? <Redacted /> : decision.text,
        searchable: `${decision.decision_id} ${decision.program_id} ${decision.text}`,
        type: 'decision' as const,
        href: `/decisions?decision=${encodeURIComponent(decision.decision_id)}`,
      })),
      ...employees.map((employee) => ({
        id: employee.employee_id,
        title: employee.employee_id,
        searchable: `${employee.employee_id} ${employee.team} ${employee.role}`,
        type: 'employee' as const,
        href: '/employees',
      })),
      ...(org?.programs ?? []).map((program) => ({
        id: program.program_id,
        title: program.program_id,
        searchable: `${program.program_id} program`,
        type: 'program' as const,
        href: `/impact-explorer?program=${encodeURIComponent(program.program_id)}`,
      })),
    ]
    const all = [...staticResults, ...dynamic]
    if (!query) return all.slice(0, 10)
    const normalized = query.toLowerCase()
    return all.filter((result) => result.searchable.toLowerCase().includes(normalized)).slice(0, 30)
  }, [decisions, employees, org, query])

  useEffect(() => {
    if (searchOpen) { setTimeout(() => inputRef.current?.focus(), 50); setQuery(''); setFocused(0) }
  }, [searchOpen])
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setSearchOpen(!searchOpen) }
      if (event.key === 'Escape' && searchOpen) setSearchOpen(false)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [searchOpen, setSearchOpen])

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowDown') { event.preventDefault(); setFocused((value) => Math.min(value + 1, results.length - 1)) }
    if (event.key === 'ArrowUp') { event.preventDefault(); setFocused((value) => Math.max(value - 1, 0)) }
    if (event.key === 'Enter' && results[focused]) { navigate(results[focused].href); setSearchOpen(false) }
  }
  if (!searchOpen) return null

  return <>
    <div className="fixed inset-0 z-50 bg-black/40" onClick={() => setSearchOpen(false)} aria-hidden="true" />
    <div className="rp-fade-in fixed left-1/2 top-[15%] z-50 w-full max-w-xl -translate-x-1/2" role="dialog" aria-label="Global search" aria-modal="true">
      <div className="overflow-hidden rounded-2xl bg-white shadow-xl">
        <div className="flex h-14 items-center gap-3 border-b border-ws-200 px-4"><Search size={18} className="text-ws-400" /><input ref={inputRef} value={query} onChange={(event) => { setQuery(event.target.value); setFocused(0) }} onKeyDown={handleKeyDown} placeholder="Search decisions, employees, programs…" className="flex-1 bg-transparent text-sm outline-none" aria-label="Search" />{query && <button onClick={() => setQuery('')} aria-label="Clear search"><X size={15} /></button>}</div>
        <div className="max-h-80 overflow-y-auto py-2">
          {results.length === 0 ? <p className="px-4 py-8 text-center text-sm text-ws-500">No results for “{query}”.</p> : results.map((result, index) => {
            const Icon = typeIcon[result.type]
            return <button key={`${result.type}:${result.id}`} className={cn('flex w-full items-center gap-3 px-4 py-2.5 text-left', index === focused ? 'bg-brand-50' : 'hover:bg-ws-50')} onClick={() => { navigate(result.href); setSearchOpen(false) }} onMouseEnter={() => setFocused(index)}><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ws-100"><Icon className="h-4 w-4 text-ws-500" /></span><span className="min-w-0 flex-1 truncate text-sm text-ws-800">{result.title}</span><span className="text-[10px] uppercase text-ws-400">{result.type}</span>{index === focused && <ArrowRight size={14} className="text-ws-400" />}</button>
          })}
        </div>
        <div className="border-t border-ws-100 px-4 py-2.5 text-[11px] text-ws-400">↑ ↓ Navigate · Enter Open · Esc Close</div>
      </div>
    </div>
  </>
}
