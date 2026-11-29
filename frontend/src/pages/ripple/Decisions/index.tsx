import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { api, ApiError } from '@/api/client'
import { useDecisions, useDecision, usePreview, useAudit, useAcknowledgements, useExplain, useOrgSummary, useProgramGraph } from '@/state/hooks'
import { useRippleActions, decisionActions, explainError } from '@/state/actions'
import { useSession } from '@/state/user'
import { useRippleToast } from '@/context/toast'
import { Button } from '@/components/ui/Button'
import { Drawer } from '@/components/ui/Drawer'
import { Tabs } from '@/components/ui/Tabs'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { StatusBadge, ClearanceBadge, Redacted } from '@/components/ui'
import type { DecisionSummary, DecisionType, Visibility, InterpretResult } from '@/types'

const selectClass = 'h-9 rounded-lg border border-ws-200 bg-white px-3 text-sm text-ws-800'
const inputClass = 'h-9 rounded-lg border border-ws-200 bg-white px-3 text-sm text-ws-800'
const types: DecisionType[] = ['Budget revision', 'Reschedule', 'Cancel', 'Suspend', 'Scope change', 'Reverse', 'Other']
const templates = ['Suspend: Security review for program 08; move milestone by 5 working days.', 'Reschedule: move the launch milestone for program 03 by 2 weeks.']

function downloadCsv(rows: DecisionSummary[]) {
  const quote = (value: unknown) => `"${String(value ?? '').split('"').join('""')}"`
  const data = [['Decision', 'Type', 'Program', 'Status', 'Visibility', 'Decider', 'Timestamp', 'Processed', 'Text'], ...rows.map((row) => [row.decision_id, row.decision_type, row.program_id, row.status, row.visibility, row.decider_id === 'REDACTED' ? 'REDACTED' : row.decider_id, row.timestamp, row.processed, row.text === 'Confidential decision' ? 'REDACTED' : row.text])]
  const blob = new Blob([data.map((line) => line.map(quote).join(',')).join('\n')], { type: 'text/csv' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = 'decisions.csv'
  link.click()
  URL.revokeObjectURL(link.href)
}

const Decisions: React.FC = () => {
  const [params, setParams] = useSearchParams()
  const { data: decisions = [], error, isLoading } = useDecisions()
  const { data: org } = useOrgSummary()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [program, setProgram] = useState('all')
  const [visibility, setVisibility] = useState('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const [drawerId, setDrawerId] = useState<string | null>(null)
  const [composerOpen, setComposerOpen] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    if (params.get('create') === '1') {
      setComposerOpen(true)
      const next = new URLSearchParams(params)
      next.delete('create')
      setParams(next, { replace: true })
    }
    const decisionId = params.get('decision')
    if (decisionId) {
      setDrawerId(decisionId)
      const next = new URLSearchParams(params)
      next.delete('decision')
      setParams(next, { replace: true })
    }
  }, [params, setParams])

  const filtered = useMemo(() => decisions.filter((row) => {
    const q = query.trim().toLowerCase()
    if (q && ![row.decision_id, row.program_id, row.decision_type, row.text === 'Confidential decision' ? '' : row.text].some((value) => value.toLowerCase().includes(q))) return false
    if (status !== 'all' && row.status !== status) return false
    if (program !== 'all' && row.program_id !== program) return false
    if (visibility !== 'all' && row.visibility !== visibility) return false
    if (from && row.timestamp.slice(0, 10) < from) return false
    if (to && row.timestamp.slice(0, 10) > to) return false
    return true
  }).sort((a, b) => b.timestamp.localeCompare(a.timestamp)), [decisions, query, status, program, visibility, from, to])
  const pages = Math.max(1, Math.ceil(filtered.length / 10))
  const visibleRows = filtered.slice((page - 1) * 10, page * 10)
  const statuses = ['Draft', 'Approved', 'Reversed']

  return <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-6 sm:px-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="text-2xl font-semibold text-ws-900">Decisions</h1><p className="mt-1 text-sm text-ws-500">Create drafts, preview downstream effects, and review the decision record.</p></div>
      <div className="flex gap-2"><Button variant="secondary" onClick={() => downloadCsv(filtered)}>Export visible rows</Button><Button onClick={() => setComposerOpen(true)}>Create decision</Button></div>
    </div>
    <div className="grid gap-3 sm:grid-cols-3">{statuses.map((item) => <div key={item} className="rounded-xl border border-ws-200 bg-white p-4"><p className="text-xs uppercase tracking-wide text-ws-500">{item}</p><p className="mt-1 text-2xl font-semibold text-ws-900">{decisions.filter((d) => d.status === item).length}</p></div>)}</div>
    <section className="space-y-4 rounded-xl border border-ws-200 bg-white p-4">
      <div className="flex flex-wrap gap-2">
        <input aria-label="Search decisions" className={`${inputClass} min-w-56 flex-1`} placeholder="Search visible decision text" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1) }} />
        <select aria-label="Status" className={selectClass} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }}><option value="all">All statuses</option>{statuses.map((s) => <option key={s}>{s}</option>)}</select>
        <select aria-label="Program" className={selectClass} value={program} onChange={(e) => { setProgram(e.target.value); setPage(1) }}><option value="all">All programs</option>{(org?.programs ?? []).map((p) => <option key={p.program_id}>{p.program_id}</option>)}</select>
        <select aria-label="Visibility" className={selectClass} value={visibility} onChange={(e) => { setVisibility(e.target.value); setPage(1) }}><option value="all">All visibility</option><option>Internal</option><option>Confidential</option></select>
        <input aria-label="From date" className={inputClass} type="date" value={from} onChange={(e) => setFrom(e.target.value)} /><input aria-label="To date" className={inputClass} type="date" value={to} onChange={(e) => setTo(e.target.value)} />
      </div>
      {error && <p role="alert" className="text-sm text-danger-700">{error.message}</p>}
      {isLoading ? <p className="py-10 text-center text-sm text-ws-500">Loading decisions…</p> : <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm"><thead className="border-b border-ws-200 text-xs uppercase text-ws-500"><tr>{['Decision', 'Type', 'Program', 'Status', 'Visibility', 'Decider', 'Timestamp', 'Processed'].map((label) => <th key={label} className="px-3 py-3">{label}</th>)}</tr></thead><tbody className="divide-y divide-ws-100">{visibleRows.map((row) => <tr key={row.decision_id} className="hover:bg-ws-50"><td className="max-w-xs px-3 py-3"><button className="font-medium text-brand-700 hover:underline" onClick={() => setDrawerId(row.decision_id)}>{row.decision_id}</button><p className="truncate text-xs text-ws-500">{row.text === 'Confidential decision' ? <Redacted /> : row.text}</p></td><td className="px-3 py-3">{row.decision_type}</td><td className="px-3 py-3">{row.program_id}</td><td className="px-3 py-3"><StatusBadge>row.status</StatusBadge></td><td className="px-3 py-3"><ClearanceBadge clearance={row.visibility} /></td><td className="px-3 py-3">{row.decider_id === 'REDACTED' ? <Redacted /> : row.decider_id}</td><td className="px-3 py-3 whitespace-nowrap">{row.timestamp}</td><td className="px-3 py-3">{row.processed ? 'Yes' : 'No'}</td></tr>)}</tbody></table>{visibleRows.length === 0 && <p className="py-10 text-center text-sm text-ws-500">No decisions match these filters.</p>}</div>}
      <div className="flex items-center justify-between text-sm text-ws-500"><span>{filtered.length} visible decisions</span><div className="flex items-center gap-2"><Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((n) => n - 1)}>Previous</Button><span>Page {page} of {pages}</span><Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => setPage((n) => n + 1)}>Next</Button></div></div>
    </section>
    <DecisionComposer open={composerOpen} onClose={() => setComposerOpen(false)} onCreated={(id) => { setComposerOpen(false); setDrawerId(id) }} />
    <DecisionWorkflowDrawer id={drawerId} onClose={() => setDrawerId(null)} onNavigate={(id) => { setDrawerId(id); navigate(`/decisions?decision=${encodeURIComponent(id)}`) }} />
  </div>
}

const DecisionComposer: React.FC<{ open: boolean; onClose: () => void; onCreated: (id: string) => void }> = ({ open, onClose, onCreated }) => {
  const [text, setText] = useState('')
  const [visibility, setVisibility] = useState<Visibility>('Internal')
  const [reverses, setReverses] = useState('')
  const [interpretation, setInterpretation] = useState<InterpretResult | null>(null)
  const [program, setProgram] = useState('')
  const [root, setRoot] = useState('')
  const [type, setType] = useState<DecisionType | ''>('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const { data: decisions = [] } = useDecisions({ status: 'Approved' })
  const { data: org } = useOrgSummary()
  const { data: graph } = useProgramGraph(program)
  const { createDraft } = useRippleActions()
  const toast = useRippleToast()

  useEffect(() => { if (open) { setInterpretation(null); setMessage(''); setText('') } }, [open])
  const interpret = async () => {
    setBusy(true); setMessage('')
    try {
      const result = await api.interpret({ text, visibility })
      setInterpretation(result)
      setProgram(result.interpretation.program_id ?? '')
      setRoot(result.interpretation.root_work_id ?? '')
      setType(result.interpretation.decision_type ?? '')
    } catch (e) { setMessage(explainError(e instanceof ApiError ? e : new Error(String(e)))) } finally { setBusy(false) }
  }
  const missing = new Set(interpretation?.interpretation.missing ?? [])
  const canSave = text.trim().length > 0 && Boolean(interpretation) && (!missing.has('program_id') || Boolean(program)) && (!missing.has('root_work_id') || Boolean(root)) && (!missing.has('decision_type') || Boolean(type))
  const save = async () => {
    if (!canSave) return
    setBusy(true); setMessage('')
    try {
      const detail = await createDraft({ text, visibility, program_id: program || undefined, root_work_id: root || undefined, decision_type: type || undefined, reverses_id: reverses || undefined })
      toast.success('Draft saved', 'Nothing is analyzed or sent until it is approved.')
      onCreated(detail.decision.decision_id)
    } catch (e) { setMessage(explainError(e instanceof ApiError ? e : new Error(String(e)))) } finally { setBusy(false) }
  }
  return <Drawer open={open} onClose={onClose} title="Create a decision draft" subtitle="Interpret plain language, resolve any missing fields, then save a draft." width="max-w-xl" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="secondary" onClick={interpret} disabled={!text.trim()} loading={busy}>Interpret</Button><Button onClick={save} disabled={!canSave || busy} loading={busy}>Save as Draft</Button></>}>
    <div className="space-y-4">
      <label className="block text-sm font-medium">Decision text<textarea rows={4} className="mt-1 w-full rounded-lg border border-ws-200 p-3 text-sm" value={text} onChange={(e) => { setText(e.target.value); setInterpretation(null) }} placeholder="Describe the proposed decision in plain English" /></label>
      <div className="flex flex-wrap items-center gap-2">{templates.map((template) => <Button key={template} size="sm" variant="secondary" onClick={() => setText(template)}>{template.slice(0, 26)}…</Button>)}</div>
      <label className="block text-sm">Visibility<select className={`${selectClass} ml-2`} value={visibility} onChange={(e) => setVisibility(e.target.value as Visibility)}><option>Internal</option><option>Confidential</option></select></label>
      <label className="block text-sm">This reverses (optional)<select className={`${selectClass} ml-2`} value={reverses} onChange={(e) => setReverses(e.target.value)}><option value="">None</option>{decisions.filter((d) => d.processed).map((d) => <option key={d.decision_id} value={d.decision_id}>{d.decision_id} · {d.decision_type}</option>)}</select></label>
      {interpretation && <div className="space-y-3 rounded-lg border border-ws-200 bg-ws-50 p-4"><p className="text-sm font-semibold">Interpretation · {interpretation.interpretation.source ?? 'server'}</p><p className="text-sm">Type: {interpretation.interpretation.decision_type} · Confidence: {interpretation.interpretation.confidence}</p>{interpretation.status === 'needs_clarification' && <><p className="text-sm text-warning-700">{interpretation.questions.join(' ') || `Please provide: ${interpretation.interpretation.missing.join(', ')}`}</p>{missing.has('program_id') && <label className="block text-sm">Program<select className={`${selectClass} ml-2`} value={program} onChange={(e) => { setProgram(e.target.value); setRoot('') }}><option value="">Choose program</option>{(org?.programs ?? []).map((p) => <option key={p.program_id}>{p.program_id}</option>)}</select></label>}{missing.has('root_work_id') && <label className="block text-sm">Root work item<select className={`${selectClass} ml-2`} value={root} onChange={(e) => setRoot(e.target.value)}><option value="">Choose work item</option>{graph?.nodes.map((node) => <option key={node.work_id} value={node.work_id} disabled={node.restricted}>{node.restricted ? 'Restricted' : `${node.work_id} · ${node.deliverable ?? ''}`}</option>)}</select></label>}{missing.has('decision_type') && <label className="block text-sm">Decision type<select className={`${selectClass} ml-2`} value={type} onChange={(e) => setType(e.target.value as DecisionType)}><option value="">Choose type</option>{types.map((t) => <option key={t}>{t}</option>)}</select></label>}</>}</div>}
      {message && <p role="alert" className="whitespace-pre-line text-sm text-danger-700">{message}</p>}
      <p className="text-xs text-ws-500">Saving creates a Draft. Nothing is analysed or sent until it is approved.</p>
    </div>
  </Drawer>
}

const DecisionWorkflowDrawer: React.FC<{ id: string | null; onClose: () => void; onNavigate: (id: string) => void }> = ({ id, onClose, onNavigate }) => {
  const { data: detail, error, isLoading, mutate } = useDecision(id)
  const { user, employees, byId } = useSession()
  const [tab, setTab] = useState('Overview')
  const [confirm, setConfirm] = useState<'approve' | 'reverse' | 'process' | null>(null)
  const [reason, setReason] = useState('')
  const [previewOpen, setPreviewOpen] = useState(false)
  const { data: preview } = usePreview(id, previewOpen || tab === 'Impact')
  const { data: audit = [] } = useAudit({ decision_id: tab === 'Audit' ? id ?? undefined : undefined, limit: 200 })
  const canManage = detail ? decisionActions(detail, { user, employees, byId, clearance: user?.clearance ?? null, isManager: user?.role === 'Manager', directReports: employees.filter((employee) => employee.manager_id === user?.employee_id), isConfidential: user?.clearance === 'Confidential' }) : null
  const canAck = Boolean(canManage && (canManage.approve || canManage.process || canManage.reverse))
  const { data: acknowledgements = [] } = useAcknowledgements(id, tab === 'Pending acknowledgements' && canAck)
  const { data: explanation, error: explainErrorResult, isLoading: explaining, trigger: explain } = useExplain(tab === 'Explain' ? id : null)
  const { approve, processDecision, reverse } = useRippleActions()
  const toast = useRippleToast()

  useEffect(() => { setTab('Overview'); setConfirm(null); setReason('') }, [id])
  const detailDecision = detail?.decision
  const confirmAction = async () => {
    if (!id || !confirm) return
    try {
      if (confirm === 'approve') {
        const result = await approve(id)
        toast.success('Decision approved', `${result.notifications.length} notifications created · ${result.notifications.filter((n) => n.content.redacted).length} redacted`)
      } else if (confirm === 'process') { await processDecision(id); toast.success('Decision processed') }
      else { const result = await reverse(id, reason || undefined); toast.success('Decision reversed', `Created ${result.decision.decision_id}`) }
      await mutate()
    } catch (e) { toast.error('Action failed', explainError(e instanceof ApiError ? e : new Error(String(e)))) }
    setConfirm(null)
  }
  const tabs = ['Overview', 'Impact', 'Excluded', 'Recipients & actions', ...(canAck ? ['Pending acknowledgements'] : []), 'Review items', 'Audit', 'Explain']
  return <Drawer open={Boolean(id)} onClose={onClose} title={detailDecision?.decision_id ?? 'Decision'} subtitle={detailDecision ? `${detailDecision.decision_type} · ${detailDecision.program_id}` : undefined} width="max-w-3xl">
    {isLoading ? <p>Loading decision…</p> : error ? <p role="alert" className="text-danger-700">{error.message}</p> : detail ? <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2"><StatusBadge>detail.decision.status</StatusBadge><ClearanceBadge clearance={detail.decision.visibility} /><span className="text-xs text-ws-500">{detail.decision.processed ? 'Processed' : 'Not processed'} · {detail.decision.timestamp}</span></div>
      {detail.note && <div className="rounded-lg border border-ws-200 bg-ws-50 px-3 py-2 text-sm">{detail.note}</div>}
      <div className="flex flex-wrap gap-2">
        {canManage?.preview && <Button size="sm" variant="secondary" onClick={() => { setPreviewOpen(true); setTab('Impact') }}>Preview impact</Button>}
        {canManage?.approve && <Button size="sm" onClick={() => { setPreviewOpen(true); setConfirm('approve') }}>Approve</Button>}
        {canManage?.process && <Button size="sm" onClick={() => setConfirm('process')}>Process</Button>}
        {canManage?.reverse && <Button size="sm" variant="danger" onClick={() => setConfirm('reverse')}>Reverse</Button>}
        {detail.decision.status === 'Approved' && detail.decision.processed && <span title="Revision is not available yet"><Button size="sm" variant="secondary" disabled>Revise</Button></span>}
        <Button size="sm" variant="secondary" onClick={() => onNavigate(detail.decision.decision_id)}>Open Impact Explorer</Button>
      </div>
      {confirm === 'reverse' && <label className="block text-sm">Reason (optional)<textarea className="mt-1 w-full rounded-lg border border-ws-200 p-2" value={reason} onChange={(e) => setReason(e.target.value)} /></label>}
      {confirm === 'approve' && preview && <p className="text-sm text-ws-600">Preview: {preview.impact.length} impacted items · {preview.recipients.length} recipients · {preview.notifications.filter((n) => n.content.redacted).length} redacted messages.</p>}
      <Tabs tabs={tabs.map((label) => ({ key: label, label }))} activeKey={tab} onChange={setTab} />
      <div className="min-h-64 space-y-3 text-sm">
        {tab === 'Overview' && <><p><strong>Decision text:</strong> {detail.decision.decision_text === 'Confidential decision' ? <Redacted /> : detail.decision.decision_text}</p><p>Decider: {detail.decision.decider_id === 'REDACTED' ? <Redacted /> : detail.decision.decider_id}</p><p>Root work item: {detail.decision.root_work_id === 'REDACTED' ? <Redacted /> : detail.decision.root_work_id}</p><div className="text-xs text-ws-500">Draft → Approved → Reversed{detail.reverses && <p>Reversal of <button className="text-brand-700 underline" onClick={() => onNavigate(detail.reverses!)}>{detail.reverses}</button></p>}{detail.reversed_by && <p>Reversed by <button className="text-brand-700 underline" onClick={() => onNavigate(detail.reversed_by!)}>{detail.reversed_by}</button></p>}</div></>}
        {tab === 'Impact' && <><p>{detail.impact.length} returned impact rows</p>{(preview?.impact ?? detail.impact).map((item) => <div key={item.work_id} className="grid grid-cols-2 gap-2 rounded-lg border border-ws-200 p-3 sm:grid-cols-4"><strong>{item.work_id}</strong><span>{item.kind} · depth {item.depth}</span><span>{item.work_status}</span><span title="Closed items are traversed but their owner is not notified (R3)">{item.notify_owner ? 'Owner notified' : 'Owner not notified'}</span><span className="col-span-2">{item.path.join(' → ')}</span><span>{item.reason}</span></div>)}</>}
        {tab === 'Excluded' && detail.excluded.map((item) => <p key={item.work_id} className="rounded border border-ws-200 p-3">{item.work_id} · {item.reason}</p>)}
        {tab === 'Recipients & actions' && detail.notifications.map((n) => <div key={n.notification_id} className="flex flex-wrap justify-between gap-2 rounded border border-ws-200 p-3"><span>{n.recipient_id} · {n.work_ids.join(', ')}</span><StatusBadge>n.status</StatusBadge>{n.content.redacted && <span>Redacted</span>}{n.content.your_items?.map((item) => <span key={item.work_id}>{item.work_id} · {item.deliverable}</span>)}</div>)}
        {tab === 'Pending acknowledgements' && (acknowledgements as Record<string, unknown>[]).map((item, i) => <pre key={i} className="rounded bg-ws-50 p-3">{JSON.stringify(item, null, 2)}</pre>)}
        {tab === 'Review items' && detail.review_items.map((item) => <p key={item.review_id} className="rounded border border-ws-200 p-3">{item.state} · {item.reason}</p>)}
        {tab === 'Audit' && audit.map((event, i) => <div key={`${event.seq ?? i}-${event.event}`} className="rounded border border-ws-200 p-3"><p>{event.event} · {event.actor ?? 'System'} · {event.ts ?? ''}</p>{event.detail.redacted === true ? <Redacted /> : <pre className="mt-2 whitespace-pre-wrap text-xs">{JSON.stringify(event.detail, null, 2)}</pre>}</div>)}
        {tab === 'Explain' && <><Button size="sm" variant="secondary" onClick={() => void explain()} loading={explaining}>Explain impact</Button>{explainErrorResult && <p role="alert" className="text-danger-700">{explainError(explainErrorResult)}</p>}{explanation && <div className="rounded border border-ws-200 p-3">{explanation.text}<span className="ml-2 text-xs text-ws-500">{explanation.source ?? 'source not returned'}</span></div>}</>}
      </div>
      <ConfirmDialog open={Boolean(confirm)} onClose={() => setConfirm(null)} onConfirm={confirmAction} title={confirm === 'approve' ? 'Approve this decision?' : confirm === 'reverse' ? 'Reverse this decision?' : 'Process this decision?'} message={confirm === 'approve' ? 'The server will approve this draft and create notifications using the preview shown above.' : confirm === 'reverse' ? 'This creates a reversal decision and reconciles existing notifications.' : 'Process this approved decision and create its impact records.'} confirmLabel={confirm === 'reverse' ? 'Reverse' : confirm === 'approve' ? 'Approve' : 'Process'} danger={confirm === 'reverse'} />
    </div> : null}
  </Drawer>
}

export default Decisions
