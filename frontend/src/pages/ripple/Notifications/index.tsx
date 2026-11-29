import React, { useEffect, useMemo, useState } from 'react'
import useSWR, { useSWRConfig } from 'swr'
import { Link } from 'react-router'
import { api, ApiError } from '@/api/client'
import { useNotifications, useDecisions } from '@/state/hooks'
import { useSession } from '@/state/user'
import { deriveSession, allowedTransitions } from '@/lib/roles'
import { explainError, fetchReviewQueueItems, reviewableDecisions } from '@/state/actions'
import { Button } from '@/components/ui/Button'
import { Drawer } from '@/components/ui/Drawer'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Redacted } from '@/components/ui/Redacted'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { useRippleToast } from '@/context/toast'
import type { DecisionSummary, Notification } from '@/types'

const tabs = [
  ['All', 'all'], ['Needs action', 'Pending'], ['In progress', 'inprogress'], ['Blocked', 'Blocked'],
  ['Corrections', 'correction'], ['Needs review', 'ReviewRequired'], ['Closed', 'closed'], ['Review queue', 'review-queue'],
] as const

function NotificationRow({ item, onOpen, selected, onSelect, canSelect }: { item: Notification; onOpen: () => void; selected: boolean; onSelect: () => void; canSelect: boolean }) {
  return <div className="flex items-start gap-3 border-b border-ws-100 p-3 hover:bg-ws-50">
    {canSelect && <input type="checkbox" aria-label={`Select ${item.notification_id}`} checked={selected} onChange={onSelect} />}
    <button className="min-w-0 flex-1 text-left" onClick={onOpen}><div className="flex flex-wrap items-center gap-2"><strong>{item.notification_id}</strong><StatusBadge>{item.status}</StatusBadge><span className="rounded-full bg-ws-100 px-2 py-0.5 text-xs">{item.kind}</span>{item.content.redacted && <span className="rounded-full bg-warning-100 px-2 py-0.5 text-xs">Redacted</span>}</div><p className="mt-1 truncate text-sm text-ws-700">{item.content.redacted ? item.content.safe_context ?? 'Restricted notification' : item.content.message ?? `Decision ${item.decision_id}`}</p><p className="mt-1 text-xs text-ws-500">Decision {item.decision_id} · {(item.content.your_items ?? []).map((x) => `${x.work_id} · ${x.deliverable} · ${x.due_date}`).join(' / ') || item.work_ids.join(', ')} · {item.created_at ?? ''}</p></button>
  </div>
}

const Notifications: React.FC = () => {
  const { user, employees } = useSession()
  const { data: notifications = [], error, isLoading } = useNotifications({ mine: true })
  const { data: decisions = [] } = useDecisions()
  const { data: reviewDecisions = [] } = useReviewTargets(decisions, user, employees)
  const [tab, setTab] = useState('all')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [detailId, setDetailId] = useState<string | null>(null)
  const [blockNote, setBlockNote] = useState('')
  const [pendingResolve, setPendingResolve] = useState<{ item: Notification; action: 'withdraw' | 'compensated' } | null>(null)
  const [resolveNote, setResolveNote] = useState('')
  const [busy, setBusy] = useState(false)
  const { mutate } = useSWRConfig()
  const toast = useRippleToast()
  const all = useMemo(() => tab === 'review-queue' ? reviewDecisions : notifications, [tab, reviewDecisions, notifications])
  const visible = useMemo(() => all.filter((n) => {
    if (tab === 'all' || tab === 'review-queue') return true
    if (tab === 'inprogress') return n.status === 'Acknowledged' || n.status === 'InProgress'
    if (tab === 'closed') return n.status === 'Completed' || n.status === 'Withdrawn'
    if (tab === 'correction') return n.kind === 'correction'
    return n.status === tab
  }).sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? '')), [all, tab])
  const detail = visible.find((n) => n.notification_id === detailId) ?? notifications.find((n) => n.notification_id === detailId) ?? reviewDecisions.find((n) => n.notification_id === detailId)

  useEffect(() => {
    if (!detail || !user) return
    if (detail.recipient_id === user.employee_id && !detail.viewed_at && tab !== 'review-queue') {
      void api.markNotificationViewed(detail.notification_id).then(() => mutate(() => true)).catch(() => { /* non-blocking */ })
    }
  }, [detail?.notification_id, detail?.viewed_at, detail?.recipient_id, user?.employee_id, tab, mutate])
  const unreadCount = notifications.filter((n) => n.status === 'Pending').length
  const counts = new Map<string, number>([['all', notifications.length], ['Pending', unreadCount], ['inprogress', notifications.filter((n) => n.status === 'Acknowledged' || n.status === 'InProgress').length], ['Blocked', notifications.filter((n) => n.status === 'Blocked').length], ['correction', notifications.filter((n) => n.kind === 'correction').length], ['ReviewRequired', notifications.filter((n) => n.status === 'ReviewRequired').length], ['closed', notifications.filter((n) => n.status === 'Completed' || n.status === 'Withdrawn').length], ['review-queue', reviewDecisions.length]])

  const refresh = () => mutate(() => true)
  const transition = async (item: Notification, to: 'Acknowledged' | 'InProgress' | 'Completed' | 'Blocked') => {
    if (to === 'Blocked' && !blockNote.trim()) { toast.warning('Add a note', 'A reason is required when blocking an item.'); return }
    setBusy(true)
    try { await api.transition(item.notification_id, { to, note: to === 'Blocked' ? blockNote : undefined }); setBlockNote(''); await refresh(); toast.success('Action updated', `${item.notification_id} is now ${to}.`) }
    catch (e) { toast.error('Action failed', explainError(e instanceof ApiError ? e : new Error(String(e)))) }
    finally { setBusy(false) }
  }
  const bulkAcknowledge = async () => {
    setBusy(true); let succeeded = 0; const failures: string[] = []
    for (const id of selectedIds) {
      try { await api.transition(id, { to: 'Acknowledged' }); succeeded++ }
      catch (e) { failures.push(`${id}: ${explainError(e instanceof ApiError ? e : new Error(String(e)))}`) }
    }
    await refresh(); setSelectedIds([]); setBusy(false)
    toast.info('Bulk acknowledgement finished', `${succeeded} acknowledged${failures.length ? ` · ${failures.length} failed` : ''}${failures.length ? `\n${failures.join('\n')}` : ''}`)
  }
  const confirmResolve = async () => {
    if (!pendingResolve) return
    setBusy(true)
    try { await api.resolveReview(pendingResolve.item.notification_id, { action: pendingResolve.action, note: resolveNote || undefined }); await refresh(); toast.success('Review resolved', pendingResolve.item.notification_id) }
    catch (e) { toast.error('Could not resolve review', explainError(e instanceof ApiError ? e : new Error(String(e)))) }
    finally { setBusy(false); setPendingResolve(null); setResolveNote('') }
  }
  const canAct = Boolean(user && detail?.recipient_id === user.employee_id && tab !== 'review-queue')

  return <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-6 sm:px-6">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-semibold text-ws-900">Notifications</h1><p className="mt-1 text-sm text-ws-500">Pending items need action; the server does not track read state.</p></div>{selectedIds.length > 0 && <Button size="sm" loading={busy} onClick={bulkAcknowledge}>Acknowledge selected ({selectedIds.length})</Button>}</div>
    <div className="grid gap-3 sm:grid-cols-4">{[['Pending', unreadCount], ['In progress', counts.get('inprogress')], ['Blocked', counts.get('Blocked')], ['Review required', counts.get('ReviewRequired')]].map(([name, count]) => <div key={name} className="rounded-xl border border-ws-200 bg-white p-4"><p className="text-xs text-ws-500">{name}</p><strong className="text-2xl">{count}</strong></div>)}</div>
    <section className="overflow-hidden rounded-xl border border-ws-200 bg-white"><div className="flex flex-wrap gap-1 border-b border-ws-200 p-2">{tabs.map(([label, key]) => <button key={key} className={`rounded-lg px-3 py-2 text-sm ${tab === key ? 'bg-brand-100 font-semibold text-brand-700' : 'text-ws-600 hover:bg-ws-50'}`} onClick={() => setTab(key)}>{label} <span className="text-xs">{counts.get(key) ?? 0}</span></button>)}</div>
      {error && <p role="alert" className="p-4 text-sm text-danger-700">{error.message}</p>}{isLoading ? <p className="p-8 text-center text-sm text-ws-500">Loading notifications…</p> : visible.map((item) => <NotificationRow key={item.notification_id} item={item} onOpen={() => setDetailId(item.notification_id)} selected={selectedIds.includes(item.notification_id)} onSelect={() => setSelectedIds((old) => old.includes(item.notification_id) ? old.filter((id) => id !== item.notification_id) : [...old, item.notification_id])} canSelect={tab !== 'review-queue' && item.status === 'Pending'} />)}{!isLoading && visible.length === 0 && <p className="p-10 text-center text-sm text-ws-500">No notifications in this view.</p>}</section>
    <Drawer open={Boolean(detail)} onClose={() => setDetailId(null)} title={detail?.notification_id} subtitle={detail ? `Decision ${detail.decision_id} · ${detail.kind}` : undefined} width="max-w-xl">
      {detail && <div className="space-y-4"><div className="flex flex-wrap items-center gap-2"><StatusBadge>{detail.status}</StatusBadge>{detail.viewed_at ? <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-xs text-emerald-700">Viewed</span> : <span className="rounded-full bg-ws-100 px-2 py-0.5 text-xs text-ws-600">Unviewed</span>}{detail.content.redacted && <span className="rounded-full bg-warning-100 px-2 py-1 text-xs">Redacted</span>}</div><p className="whitespace-pre-wrap text-sm">{detail.content.redacted ? <Redacted /> : detail.content.message ?? detail.content.safe_context ?? 'No message returned.'}</p>{detail.content.redacted && detail.content.safe_context && <p className="text-sm text-ws-600">{detail.content.safe_context}</p>}<div><h3 className="font-medium">Your items</h3>{(detail.content.your_items ?? []).map((item) => <p key={item.work_id} className="border-b border-ws-100 py-2 text-sm">{item.work_id} · {item.deliverable} · due {item.due_date}</p>)}</div><div><h3 className="font-medium">History</h3>{(detail.history ?? []).map((event, i) => <p key={i} className="border-l-2 border-ws-200 py-1 pl-3 text-xs">{typeof event === 'string' ? event : JSON.stringify(event)}</p>)}</div>{detail.supersedes_id && <p className="text-sm">Corrects {detail.supersedes_id}</p>}<div className="flex flex-wrap gap-2"><Link className="text-sm text-brand-700 underline" to={`/decisions?decision=${encodeURIComponent(detail.decision_id)}`}>Open decision</Link>{detail.content.your_items?.[0] && <Link className="text-sm text-brand-700 underline" to={`/my-tasks?task=${encodeURIComponent(detail.notification_id)}`}>Open task</Link>}</div>{canAct && allowedTransitions(detail.status).length > 0 && <div className="space-y-2 border-t border-ws-200 pt-4"><p className="font-medium">Update action</p>{allowedTransitions(detail.status).includes('Blocked') && <textarea aria-label="Block note" className="w-full rounded-lg border border-ws-200 p-2 text-sm" placeholder="Reason required to block" value={blockNote} onChange={(e) => setBlockNote(e.target.value)} />}<div className="flex flex-wrap gap-2">{allowedTransitions(detail.status).map((next) => <Button key={next} size="sm" variant={next === 'Blocked' ? 'danger' : 'primary'} disabled={busy} onClick={() => void transition(detail, next as 'Acknowledged' | 'InProgress' | 'Completed' | 'Blocked')}>{next === 'InProgress' ? 'Start' : next === 'Completed' ? 'Complete' : next === 'Acknowledged' ? 'Acknowledge' : 'Block'}</Button>)}</div></div>}{tab === 'review-queue' && user?.employee_id !== detail.recipient_id && <div className="space-y-2 border-t border-ws-200 pt-4"><label className="block text-sm">Resolution note<textarea className="mt-1 w-full rounded border border-ws-200 p-2" value={resolveNote} onChange={(e) => setResolveNote(e.target.value)} /></label><div className="flex gap-2"><Button size="sm" variant="danger" onClick={() => setPendingResolve({ item: detail, action: 'withdraw' })}>Withdraw</Button><Button size="sm" onClick={() => setPendingResolve({ item: detail, action: 'compensated' })}>Mark compensated</Button></div></div>}</div>}
    </Drawer>
    <ConfirmDialog open={Boolean(pendingResolve)} onClose={() => setPendingResolve(null)} onConfirm={() => void confirmResolve()} title={pendingResolve?.action === 'withdraw' ? 'Withdraw this action?' : 'Mark this action compensated?'} message="This resolves a review-required notification on the server." confirmLabel="Resolve" danger loading={busy} />
  </div>
}

function useReviewTargets(decisions: DecisionSummary[] | undefined, user: ReturnType<typeof useSession>['user'], employees: ReturnType<typeof useSession>['employees']) {
  const targets = useMemo(() => reviewableDecisions(decisions ?? [], deriveSession(user, employees)), [decisions, user, employees])
  return useSWR<Notification[]>(targets.length ? ['review-queue', user?.employee_id, targets.map((d) => d.decision_id).join(',')] : null, async () => {
    return fetchReviewQueueItems(decisions ?? [], deriveSession(user, employees), (decisionId) => api.listNotifications({ mine: false, decision_id: decisionId, status: 'ReviewRequired' }))
  })
}

export default Notifications
