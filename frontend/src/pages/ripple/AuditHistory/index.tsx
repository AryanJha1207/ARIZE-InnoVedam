import React, { useEffect, useMemo, useState } from 'react'
import { api } from '@/api/client'
import { useAudit, useDecisions } from '@/state/hooks'
import { auditEventDetail } from '@/lib/audit'
import { Button } from '@/components/ui/Button'
import { Drawer } from '@/components/ui/Drawer'
import { Redacted } from '@/components/ui/Redacted'
import { EntityLink } from '@/components/ui/EntityLink'
import { useRippleToast } from '@/context/toast'
import type { AuditEvent } from '@/types'

const inputClass = 'h-9 rounded-lg border border-ws-200 bg-white px-3 text-sm text-ws-800'
const knownEvents = ['decision_received', 'interpretation_validated', 'held_no_action', 'approved', 'impact_computed', 'notification_created', 'acknowledged', 'status_changed', 'action_reconciled', 'reversal_needs_review', 'resolved']

function exportAudit(rows: AuditEvent[]) {
  const quote = (value: unknown) => `"${String(value ?? '').split('"').join('""')}"`
  const content = [['seq', 'ts', 'decision_id', 'event', 'actor', 'detail'], ...rows.map((event) => [event.seq, event.ts, event.decision_id, event.event, event.actor, auditEventDetail(event.detail) ?? 'REDACTED'])]
  const anchor = document.createElement('a'); anchor.href = URL.createObjectURL(new Blob([content.map((row) => row.map(quote).join(',')).join('\n')], { type: 'text/csv' })); anchor.download = 'audit-report.csv'; anchor.click(); URL.revokeObjectURL(anchor.href)
}

const AuditHistory: React.FC = () => {
  const { data: decisions = [] } = useDecisions()
  const [decisionId, setDecisionId] = useState('')
  const [actor, setActor] = useState('all')
  const [eventType, setEventType] = useState('all')
  const [query, setQuery] = useState('')
  const [chain, setChain] = useState(false)
  const [chainEvents, setChainEvents] = useState<AuditEvent[] | null>(null)
  const [selected, setSelected] = useState<AuditEvent | null>(null)
  const { data = [], error, isLoading } = useAudit({ decision_id: decisionId || undefined, limit: 200 })
  const toast = useRippleToast()
  const selectedDecision = decisions.find((d) => d.decision_id === decisionId)
  const counterpartId = selectedDecision?.reverses_id ?? decisions.find((d) => d.reverses_id === decisionId)?.decision_id
  useEffect(() => {
    let active = true
    if (!chain || !decisionId || !counterpartId) { setChainEvents(null); return }
    Promise.all([api.getAudit({ decision_id: decisionId, limit: 200 }), api.getAudit({ decision_id: counterpartId, limit: 200 })]).then((sets) => { if (active) setChainEvents(sets.flat()) }).catch(() => { if (active) { setChainEvents(null); toast.error('Could not load reversal chain') } })
    return () => { active = false }
  }, [chain, decisionId, counterpartId, toast])
  const source = chainEvents ?? data
  const actors = [...new Set(source.map((event) => event.actor).filter((value): value is string => Boolean(value)))].sort()
  const types = [...new Set([...knownEvents, ...source.map((event) => event.event)])].sort()
  const filtered = useMemo(() => source.filter((event) => {
    if (actor !== 'all' && event.actor !== actor) return false
    if (eventType !== 'all' && event.event !== eventType) return false
    const safeDetail = auditEventDetail(event.detail) ?? ''
    const text = `${event.decision_id ?? ''} ${event.event} ${event.actor ?? ''} ${safeDetail}`.toLowerCase()
    return !query || text.includes(query.toLowerCase())
  }).sort((a, b) => (b.seq ?? 0) - (a.seq ?? 0) || (b.ts ?? '').localeCompare(a.ts ?? '')), [source, actor, eventType, query])
  const grouped = new Map<string, AuditEvent[]>()
  filtered.forEach((event) => { const day = event.ts?.slice(0, 10) ?? 'Date unavailable'; grouped.set(day, [...(grouped.get(day) ?? []), event]) })

  return <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-6 sm:px-6">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-semibold text-ws-900">Audit History</h1><p className="mt-1 text-sm text-ws-500">Events returned by the server. Restricted event details stay redacted.</p></div><Button variant="secondary" onClick={() => exportAudit(filtered)}>Export Audit Report</Button></div>
    <div className="flex flex-wrap gap-2"><input className={`${inputClass} min-w-48 flex-1`} aria-label="Search audit" placeholder="Search events" value={query} onChange={(e) => setQuery(e.target.value)} /><select aria-label="Decision filter" className={inputClass} value={decisionId} onChange={(e) => { setDecisionId(e.target.value); setChainEvents(null) }}><option value="">All decisions</option>{decisions.map((d) => <option key={d.decision_id}>{d.decision_id}</option>)}</select><select aria-label="Actor filter" className={inputClass} value={actor} onChange={(e) => setActor(e.target.value)}><option value="all">All actors</option>{actors.map((value) => <option key={value}>{value}</option>)}</select><select aria-label="Event type filter" className={inputClass} value={eventType} onChange={(e) => setEventType(e.target.value)}><option value="all">All event types</option>{types.map((value) => <option key={value}>{value}</option>)}</select><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={chain} disabled={!counterpartId} onChange={(e) => setChain(e.target.checked)} />Reversal chain</label></div>
    {error && <p role="alert" className="text-sm text-danger-700">{error.message}</p>}{isLoading && <p className="text-sm text-ws-500">Loading audit events…</p>}<p className="text-xs text-ws-500">{filtered.length} visible events · maximum 200 fetched</p>
    <div className="space-y-5">{[...grouped.entries()].map(([day, events]) => <section key={day} className="rounded-xl border border-ws-200 bg-white p-4"><h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-ws-500">{day}</h2><div className="space-y-2">{events.map((event, index) => <button key={`${event.seq ?? index}-${event.event}`} onClick={() => setSelected(event)} className="flex w-full items-start justify-between gap-3 rounded-lg border border-ws-100 p-3 text-left hover:bg-ws-50"><span><strong>{event.event}</strong><span className="ml-2 rounded-full bg-ws-100 px-2 py-0.5 text-xs">{event.actor ?? 'System'}</span><p className="mt-1 text-xs text-ws-500">{event.decision_id && `Decision ${event.decision_id} · `}{event.ts ?? 'Timestamp not returned'}{event.detail.redacted === true && ' · Restricted details'}</p></span><span className="font-mono text-xs text-ws-400">{event.seq ?? '—'}</span></button>)}</div></section>)}</div>
    {!filtered.length && !isLoading && <p className="rounded-xl border border-ws-200 bg-white p-10 text-center text-sm text-ws-500">No events match these filters.</p>}
    <Drawer open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.event} subtitle={selected ? `Event ${selected.seq ?? '—'} · ${selected.ts ?? 'timestamp unavailable'}` : undefined} width="max-w-lg">{selected && <div className="space-y-3 text-sm"><p className="flex items-center gap-2">Actor: {selected.actor ? <EntityLink kind="employee" id={selected.actor} /> : 'System'}</p><p className="flex items-center gap-2">Decision: {selected.decision_id ? <EntityLink kind="decision" id={selected.decision_id} /> : '—'}</p><h3 className="font-medium">Detail</h3>{auditEventDetail(selected.detail) === null ? <Redacted /> : <pre className="overflow-auto rounded-lg bg-ws-50 p-3 text-xs">{auditEventDetail(selected.detail)}</pre>}</div>}</Drawer>
  </div>
}

export default AuditHistory
