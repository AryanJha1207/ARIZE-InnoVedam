import React, { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useSWRConfig } from 'swr'
import { api, ApiError } from '@/api/client'
import { useNotifications } from '@/state/hooks'
import { useSession } from '@/state/user'
import { allowedTransitions, canTransition } from '@/lib/roles'
import { explainError } from '@/state/actions'
import { Button } from '@/components/ui/Button'
import { Drawer } from '@/components/ui/Drawer'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { Redacted } from '@/components/ui/Redacted'
import { EntityLink } from '@/components/ui/EntityLink'
import { useRippleToast } from '@/context/toast'
import type { Notification } from '@/types'

const normal = ['Pending', 'Acknowledged', 'InProgress', 'Blocked', 'Completed'] as const
const inputClass = 'h-9 rounded-lg border border-ws-200 bg-white px-3 text-sm text-ws-800'

function exportTasks(rows: Notification[]) {
  const quote = (value: unknown) => `"${String(value ?? '').split('"').join('""')}"`
  const data = [['Notification', 'Decision', 'Status', 'Kind', 'Work items', 'Message'], ...rows.map((row) => [row.notification_id, row.decision_id, row.status, row.kind, row.work_ids.join(' '), row.content.redacted ? 'REDACTED' : row.content.message])]
  const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([data.map((r) => r.map(quote).join(',')).join('\n')], { type: 'text/csv' })); link.download = 'my-tasks.csv'; link.click(); URL.revokeObjectURL(link.href)
}

const MyTasks: React.FC = () => {
  const [params, setParams] = useSearchParams()
  const { data = [], error, isLoading, mutate } = useNotifications({ mine: true })
  const { user } = useSession()
  const { mutate: globalMutate } = useSWRConfig()
  const toast = useRippleToast()
  const [taskId, setTaskId] = useState<string | null>(params.get('task'))
  const [statusFilter, setStatusFilter] = useState('all')
  const [kindFilter, setKindFilter] = useState('all')
  const [programFilter, setProgramFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [view, setView] = useState<'board' | 'list'>('board')
  const [blockedNote, setBlockedNote] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  useEffect(() => { const id = params.get('task'); if (id) setTaskId(id) }, [params])
  const filtered = useMemo(() => data.filter((item) => {
    if (statusFilter !== 'all' && item.status !== statusFilter) return false
    if (kindFilter !== 'all' && item.kind !== kindFilter) return false
    if (programFilter !== 'all' && !item.content.your_items?.some((x) => x.program_id === programFilter)) return false
    const q = search.toLowerCase().trim()
    return !q || `${item.notification_id} ${item.decision_id} ${item.work_ids.join(' ')} ${item.content.redacted ? '' : item.content.message ?? ''}`.toLowerCase().includes(q)
  }), [data, statusFilter, kindFilter, programFilter, search])
  const selected = data.find((item) => item.notification_id === taskId)
  useEffect(() => {
    if (!selected || !user) return
    if (selected.recipient_id === user.employee_id && !selected.viewed_at) {
      void api.markNotificationViewed(selected.notification_id).then(() => { void mutate(); void globalMutate(() => true) }).catch(() => { /* non-blocking */ })
    }
  }, [selected?.notification_id, selected?.viewed_at, selected?.recipient_id, user?.employee_id, mutate, globalMutate])
  const metrics = [['Assigned', data.length], ['Pending', data.filter((n) => n.status === 'Pending').length], ['In progress', data.filter((n) => n.status === 'InProgress').length], ['Completed', data.filter((n) => n.status === 'Completed').length]] as const

  const transition = async (item: Notification, to: 'Acknowledged' | 'InProgress' | 'Completed' | 'Blocked') => {
    if (!canTransition(item, { user, employees: [], byId: {}, clearance: user?.clearance ?? null, isManager: user?.role === 'Manager', directReports: [], isConfidential: user?.clearance === 'Confidential' })) { toast.error('Action unavailable', 'Only the assigned recipient can update this task.'); return }
    if (!allowedTransitions(item.status).includes(to)) { toast.warning('Transition unavailable', `${item.status} cannot move to ${to}.`); return }
    if (to === 'Blocked' && !blockedNote.trim()) { toast.warning('Add a note', 'A reason is required when blocking an item.'); return }
    setBusyId(item.notification_id)
    try { await api.transition(item.notification_id, { to, note: to === 'Blocked' ? blockedNote : undefined }); setBlockedNote(''); await mutate(); await globalMutate(() => true); toast.success('Task updated', `${item.notification_id} is now ${to}.`) }
    catch (e) { toast.error('Could not update task', explainError(e instanceof ApiError ? e : new Error(String(e)))) }
    finally { setBusyId(null) }
  }

  const closeDrawer = () => { setTaskId(null); const next = new URLSearchParams(params); next.delete('task'); setParams(next, { replace: true }) }
  const card = (item: Notification) => <button key={item.notification_id} onClick={() => { setTaskId(item.notification_id); const next = new URLSearchParams(params); next.set('task', item.notification_id); setParams(next, { replace: true }) }} className="w-full rounded-lg border border-ws-200 bg-white p-3 text-left shadow-sm hover:border-brand-300"><div className="flex items-start justify-between gap-2"><strong className="text-sm">{item.notification_id}</strong><StatusBadge>{item.status}</StatusBadge></div><p className="mt-2 line-clamp-2 text-sm">{item.content.redacted ? 'Restricted notification' : item.content.message ?? `Decision ${item.decision_id}`}</p><div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-ws-500"><EntityLink kind="decision" id={item.decision_id} />{item.work_ids.map((wid) => <EntityLink key={wid} kind="work" id={wid} decisionId={item.decision_id} />)}</div></button>

  return <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-6 sm:px-6">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-semibold text-ws-900">My Tasks</h1><p className="mt-1 text-sm text-ws-500">Actions assigned to your session from decision notifications.</p></div><Button variant="secondary" onClick={() => exportTasks(filtered)}>Export CSV</Button></div>
    <div className="grid gap-3 sm:grid-cols-4">{metrics.map(([label, count]) => <div key={label} className="rounded-xl border border-ws-200 bg-white p-4"><p className="text-xs text-ws-500">{label}</p><strong className="text-2xl">{count}</strong></div>)}</div>
    <div className="flex flex-wrap gap-2"><input className={`${inputClass} min-w-52 flex-1`} aria-label="Search tasks" placeholder="Search tasks" value={search} onChange={(e) => setSearch(e.target.value)} /><select aria-label="Filter status" className={inputClass} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}><option value="all">All statuses</option>{[...normal, 'Withdrawn', 'ReviewRequired'].map((status) => <option key={status}>{status}</option>)}</select><select aria-label="Filter kind" className={inputClass} value={kindFilter} onChange={(e) => setKindFilter(e.target.value)}><option value="all">All kinds</option><option>action</option><option>correction</option></select><select aria-label="Filter program" className={inputClass} value={programFilter} onChange={(e) => setProgramFilter(e.target.value)}><option value="all">All programs</option>{[...new Set(data.flatMap((n) => n.content.your_items?.map((x) => x.program_id) ?? []))].map((p) => <option key={p}>{p}</option>)}</select><Button size="sm" variant={view === 'board' ? 'primary' : 'secondary'} onClick={() => setView('board')}>Board</Button><Button size="sm" variant={view === 'list' ? 'primary' : 'secondary'} onClick={() => setView('list')}>List</Button></div>
    {error && <p role="alert" className="text-sm text-danger-700">{error.message}</p>}{isLoading ? <p>Loading tasks…</p> : view === 'board' ? <div className="grid gap-3 xl:grid-cols-5">{normal.map((status) => <section key={status} className="min-h-56 rounded-xl border border-ws-200 bg-ws-50 p-3"><h2 className="mb-3 text-sm font-semibold">{status} <span className="text-ws-400">{filtered.filter((n) => n.status === status).length}</span></h2><div className="space-y-2">{filtered.filter((n) => n.status === status).map(card)}</div></section>)}<section className="min-h-40 rounded-xl border border-ws-200 bg-ws-50 p-3"><h2 className="mb-3 text-sm font-semibold">System</h2><div className="space-y-2">{filtered.filter((n) => n.status === 'Withdrawn' || n.status === 'ReviewRequired').map(card)}</div></section></div> : <div className="overflow-x-auto rounded-xl border border-ws-200 bg-white"><table className="w-full min-w-[700px] text-left text-sm"><thead><tr className="border-b border-ws-200 text-xs uppercase text-ws-500">{['Task', 'Decision', 'Status', 'Kind', 'Your items', 'Move to'].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead><tbody className="divide-y divide-ws-100">{filtered.map((item) => <tr key={item.notification_id}><td className="p-3"><button className="text-brand-700 underline" onClick={() => setTaskId(item.notification_id)}>{item.notification_id}</button></td><td className="p-3">{item.decision_id}</td><td className="p-3"><StatusBadge>{item.status}</StatusBadge></td><td className="p-3">{item.kind}</td><td className="p-3">{item.work_ids.join(', ')}</td><td className="p-3"><select aria-label={`Move ${item.notification_id}`} className={inputClass} value="" disabled={!allowedTransitions(item.status).length || busyId === item.notification_id} onChange={(e) => e.target.value && void transition(item, e.target.value as 'Acknowledged' | 'InProgress' | 'Completed' | 'Blocked')}><option value="">Move to…</option>{allowedTransitions(item.status).map((next) => <option key={next}>{next}</option>)}</select></td></tr>)}</tbody></table></div>}
    <Drawer open={Boolean(selected)} onClose={closeDrawer} title={selected?.notification_id} subtitle={selected ? `Decision ${selected.decision_id}` : undefined} width="max-w-xl">{selected && <div className="space-y-4"><StatusBadge>{selected.status}</StatusBadge><p className="whitespace-pre-wrap text-sm">{selected.content.redacted ? <Redacted /> : selected.content.message ?? 'No message returned.'}</p><div>{selected.content.your_items?.map((item) => <p key={item.work_id} className="border-b border-ws-100 py-2 text-sm">{item.work_id} · {item.deliverable} · due {item.due_date}</p>)}</div>{allowedTransitions(selected.status).includes('Blocked') && <textarea className="w-full rounded border border-ws-200 p-2 text-sm" aria-label="Block note" placeholder="Reason required to block" value={blockedNote} onChange={(e) => setBlockedNote(e.target.value)} />}{allowedTransitions(selected.status).length > 0 && <div className="flex flex-wrap gap-2">{allowedTransitions(selected.status).map((to) => <Button key={to} size="sm" disabled={busyId === selected.notification_id} loading={busyId === selected.notification_id} variant={to === 'Blocked' ? 'danger' : 'primary'} onClick={() => void transition(selected, to as 'Acknowledged' | 'InProgress' | 'Completed' | 'Blocked')}>{to}</Button>)}</div>}</div>}</Drawer>
  </div>
}

export default MyTasks
