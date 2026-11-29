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
import { simulateImpactBFS } from '@/lib/graphLayout'
import { DEMO_SCENARIOS, type DemoScenarioConfig } from '@/lib/demoConfig'
import type { DecisionSummary, DecisionType, Visibility, InterpretResult, ImpactItem, AuditEvent } from '@/types'

const selectClass = 'h-9 rounded-lg border border-ws-200 bg-white px-3 text-sm text-ws-800 focus:outline-none focus:ring-2 focus:ring-brand-500'
const inputClass = 'h-9 rounded-lg border border-ws-200 bg-white px-3 text-sm text-ws-800 focus:outline-none focus:ring-2 focus:ring-brand-500'
const types: DecisionType[] = ['Budget revision', 'Reschedule', 'Cancel', 'Suspend', 'Scope change', 'Reverse', 'Other']
const templates = [
  'Suspend: Security review for program 08; move milestone by 5 working days.',
  'Reschedule: move the launch milestone for program 03 by 2 weeks.',
  'Budget revision: Build for program 01; apply revised operational instruction.',
]

function downloadCsv(rows: DecisionSummary[]) {
  const quote = (value: unknown) => `"${String(value ?? '').split('"').join('""')}"`
  const data = [
    ['Decision', 'Type', 'Program', 'Status', 'Visibility', 'Decider', 'Timestamp', 'Processed', 'Text'],
    ...rows.map((row) => [
      row.decision_id,
      row.decision_type,
      row.program_id,
      row.status,
      row.visibility,
      row.decider_id === 'REDACTED' ? 'REDACTED' : row.decider_id,
      row.timestamp,
      row.processed ? 'Yes' : 'No',
      row.text === 'Confidential decision' ? 'REDACTED' : row.text,
    ]),
  ]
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
  const [activeScenario, setActiveScenario] = useState<DemoScenarioConfig | null>(null)
  const [resettingDemo, setResettingDemo] = useState(false)
  const { removeDecision } = useRippleActions()
  const toast = useRippleToast()
  const navigate = useNavigate()

  const demoDecisions = useMemo(
    () => decisions.filter((d) => d.decision_id.startsWith('D')),
    [decisions],
  )

  const handleResetDemo = async () => {
    if (resettingDemo || demoDecisions.length === 0) return
    setResettingDemo(true)
    try {
      for (const d of demoDecisions) {
        await removeDecision(d.decision_id)
      }
      if (drawerId && demoDecisions.some((d) => d.decision_id === drawerId)) {
        setDrawerId(null)
      }
      toast.success('Demo reset', 'Removed added demo decisions and their notifications.')
    } catch (e) {
      toast.error('Reset failed', explainError(e instanceof ApiError ? e : new Error(String(e))))
    } finally {
      setResettingDemo(false)
    }
  }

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

  return (
    <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ws-900">Decisions</h1>
          <p className="mt-1 text-sm text-ws-500">Create drafts, preview downstream effects, and review the decision record.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => downloadCsv(filtered)}>Export visible rows</Button>
          <Button onClick={() => { setActiveScenario(null); setComposerOpen(true) }}>Create decision</Button>
        </div>
      </div>

      {/* DEMO SCENARIOS */}
      <section className="rounded-xl border border-brand-200 bg-brand-50/40 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-widest text-brand-700">DEMO SCENARIOS</p>
          <div className="flex items-center gap-2">
            <span className="text-xs text-ws-500">Prepared interactive governance workflow</span>
            {demoDecisions.length > 0 && (
              <Button
                size="sm"
                variant="secondary"
                loading={resettingDemo}
                onClick={() => void handleResetDemo()}
              >
                Reset Demo ({demoDecisions.length})
              </Button>
            )}
          </div>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {DEMO_SCENARIOS.map((scenario) => (
            <div key={scenario.id} className="flex flex-col justify-between gap-3 rounded-xl border border-ws-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-ws-900">{scenario.title}</h2>
                  <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-semibold text-brand-800">
                    {scenario.program_id} · {scenario.root_work_id}
                  </span>
                </div>
                <p className="text-xs text-ws-600 leading-relaxed">{scenario.description}</p>
              </div>
              <Button
                size="sm"
                className="shrink-0"
                onClick={() => {
                  setActiveScenario(scenario)
                  setComposerOpen(true)
                }}
              >
                Load Demo Decision
              </Button>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-3">
        {statuses.map((item) => (
          <div key={item} className="rounded-xl border border-ws-200 bg-white p-4">
            <p className="text-xs uppercase tracking-wide text-ws-500">{item}</p>
            <p className="mt-1 text-2xl font-semibold text-ws-900">{decisions.filter((d) => d.status === item).length}</p>
          </div>
        ))}
      </div>

      <section className="space-y-4 rounded-xl border border-ws-200 bg-white p-4">
        <div className="flex flex-wrap gap-2">
          <input
            aria-label="Search decisions"
            className={`${inputClass} min-w-56 flex-1`}
            placeholder="Search visible decision text"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setPage(1) }}
          />
          <select aria-label="Status" className={selectClass} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }}>
            <option value="all">All statuses</option>
            {statuses.map((s) => <option key={s}>{s}</option>)}
          </select>
          <select aria-label="Program" className={selectClass} value={program} onChange={(e) => { setProgram(e.target.value); setPage(1) }}>
            <option value="all">All programs</option>
            {(org?.programs ?? []).map((p) => <option key={p.program_id}>{p.program_id}</option>)}
          </select>
          <select aria-label="Visibility" className={selectClass} value={visibility} onChange={(e) => { setVisibility(e.target.value); setPage(1) }}>
            <option value="all">All visibility</option>
            <option>Internal</option>
            <option>Confidential</option>
          </select>
          <input aria-label="From date" className={inputClass} type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <input aria-label="To date" className={inputClass} type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>

        {error && <p role="alert" className="text-sm text-danger-700">{error.message}</p>}

        {isLoading ? (
          <p className="py-10 text-center text-sm text-ws-500">Loading decisions…</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="border-b border-ws-200 text-xs uppercase text-ws-500">
                <tr>
                  {['Decision', 'Type', 'Program', 'Status', 'Visibility', 'Decider', 'Timestamp', 'Processed'].map((label) => (
                    <th key={label} className="px-3 py-3">{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-ws-100">
                {visibleRows.map((row) => (
                  <tr key={row.decision_id} className="hover:bg-ws-50">
                    <td className="max-w-xs px-3 py-3">
                      <button className="font-medium text-brand-700 hover:underline" onClick={() => setDrawerId(row.decision_id)}>
                        {row.decision_id}
                      </button>
                      <p className="truncate text-xs text-ws-500">
                        {row.text === 'Confidential decision' ? <Redacted /> : row.text}
                      </p>
                    </td>
                    <td className="px-3 py-3">{row.decision_type}</td>
                    <td className="px-3 py-3">{row.program_id}</td>
                    <td className="px-3 py-3"><StatusBadge>{row.status}</StatusBadge></td>
                    <td className="px-3 py-3"><ClearanceBadge clearance={row.visibility} /></td>
                    <td className="px-3 py-3">{row.decider_id === 'REDACTED' ? <Redacted /> : row.decider_id}</td>
                    <td className="px-3 py-3 whitespace-nowrap">{row.timestamp}</td>
                    <td className="px-3 py-3">{row.processed ? 'Yes' : 'No'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {visibleRows.length === 0 && <p className="py-10 text-center text-sm text-ws-500">No decisions match these filters.</p>}
          </div>
        )}

        <div className="flex items-center justify-between text-sm text-ws-500">
          <span>{filtered.length} visible decisions</span>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((n) => n - 1)}>Previous</Button>
            <span>Page {page} of {pages}</span>
            <Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => setPage((n) => n + 1)}>Next</Button>
          </div>
        </div>
      </section>

      <DecisionComposer
        open={composerOpen}
        initialScenario={activeScenario}
        onClose={() => { setComposerOpen(false); setActiveScenario(null) }}
        onCreated={(id) => {
          setComposerOpen(false)
          setActiveScenario(null)
          setDrawerId(id)
        }}
      />

      <DecisionWorkflowDrawer
        id={drawerId}
        onClose={() => setDrawerId(null)}
        onNavigate={(id) => {
          setDrawerId(id)
          navigate(`/decisions?decision=${encodeURIComponent(id)}`)
        }}
      />
    </div>
  )
}

const DecisionComposer: React.FC<{ open: boolean; initialScenario: DemoScenarioConfig | null; onClose: () => void; onCreated: (id: string) => void }> = ({ open, initialScenario, onClose, onCreated }) => {
  const [text, setText] = useState('')
  const [visibility, setVisibility] = useState<Visibility>('Internal')
  const [reverses, setReverses] = useState('')
  const [interpretation, setInterpretation] = useState<InterpretResult | null>(null)
  const [program, setProgram] = useState('')
  const [root, setRoot] = useState('')
  const [type, setType] = useState<DecisionType | ''>('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const { isConfidential } = useSession()
  const { data: decisions = [] } = useDecisions({ status: 'Approved' })
  const { data: org } = useOrgSummary()
  const { data: graph } = useProgramGraph(program || null)
  const { createDraft, approve } = useRippleActions()
  const toast = useRippleToast()

  useEffect(() => {
    if (open) {
      setInterpretation(null)
      setMessage('')
      if (initialScenario) {
        setText(initialScenario.text)
        setVisibility(initialScenario.visibility)
        setReverses('')
        setProgram(initialScenario.program_id)
        setRoot(initialScenario.root_work_id)
        setType(initialScenario.decision_type)
      } else {
        setText('')
        setVisibility('Internal')
        setReverses('')
        setProgram('')
        setRoot('')
        setType('')
      }
    }
  }, [open, initialScenario])

  // Debounce interpret after 600ms of typing
  useEffect(() => {
    if (!text.trim() || !open) return
    const timer = setTimeout(() => {
      void runInterpret()
    }, 600)
    return () => clearTimeout(timer)
  }, [text, visibility, open])

  const runInterpret = async () => {
    if (!text.trim()) return
    setBusy(true)
    setMessage('')
    try {
      const result = await api.interpret({ text, visibility })
      setInterpretation(result)
      setProgram(result.interpretation.program_id ?? '')
      setRoot(result.interpretation.root_work_id ?? '')
      setType(result.interpretation.decision_type ?? '')
      setReverses(result.interpretation.reverses_id ?? '')
    } catch (e) {
      setMessage(explainError(e instanceof ApiError ? e : new Error(String(e))))
    } finally {
      setBusy(false)
    }
  }

  const simulatedBlast = useMemo(() => {
    if (!graph || !root) return []
    return simulateImpactBFS(root, graph.nodes, graph.edges)
  }, [graph, root])

  const missing = new Set(interpretation?.interpretation.missing ?? [])
  const canSave = text.trim().length > 0 &&
    Boolean(interpretation) &&
    (!missing.has('program_id') || Boolean(program)) &&
    (!missing.has('root_work_id') || Boolean(root)) &&
    (!missing.has('decision_type') || Boolean(type))

  const save = async (andApprove = false) => {
    if (!canSave) return
    setBusy(true)
    setMessage('')
    try {
      const effectiveVisibility: Visibility = isConfidential ? visibility : 'Internal'
      const detail = await createDraft({
        text,
        visibility: effectiveVisibility,
        program_id: program || undefined,
        root_work_id: root || undefined,
        decision_type: type || undefined,
        reverses_id: reverses || undefined,
      })
      if (andApprove) {
        const approved = await approve(detail.decision.decision_id)
        const notifs = approved.notifications ?? []
        toast.success(
          'Decision created & approved',
          `${notifs.length} notifications created · ${notifs.filter((n) => Boolean(n.content?.redacted)).length} redacted`
        )
      } else {
        toast.success('Draft saved', 'Nothing is analyzed or sent until it is approved.')
      }
      onCreated(detail.decision.decision_id)
    } catch (e) {
      setMessage(explainError(e instanceof ApiError ? e : new Error(String(e))))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Create a decision draft"
      subtitle="Describe in plain English, review interpretation, resolve missing fields, then save."
      width="max-w-xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant="secondary" onClick={runInterpret} disabled={!text.trim() || busy} loading={busy}>Interpret</Button>
          <Button variant="secondary" onClick={() => void save(false)} disabled={!canSave || busy} loading={busy}>Save as Draft</Button>
          <Button onClick={() => void save(true)} disabled={!canSave || busy} loading={busy}>Save &amp; Approve</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-ws-800">
            Decision text
            <textarea
              rows={4}
              className="mt-1 w-full rounded-lg border border-ws-200 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              value={text}
              onChange={(e) => { setText(e.target.value); setInterpretation(null) }}
              placeholder="Describe the proposed decision in plain English (e.g. 'Suspend: Security review for program 08; move milestone by 5 working days.')"
            />
          </label>
        </div>

        <div>
          <p className="text-xs font-medium text-ws-500 mb-1.5">Quick template fills</p>
          <div className="flex flex-wrap gap-1.5">
            {templates.map((template) => (
              <button
                key={template}
                type="button"
                className="rounded-lg border border-ws-200 bg-ws-50 px-2.5 py-1 text-xs text-ws-700 hover:bg-ws-100 hover:text-ws-900 transition-colors text-left"
                onClick={() => setText(template)}
              >
                {template.slice(0, 38)}…
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-ws-100">
          <div>
            <label className="block text-xs font-medium text-ws-600 mb-1">Visibility</label>
            <select
              className={`${selectClass} w-full`}
              value={isConfidential ? visibility : 'Internal'}
              onChange={(e) => setVisibility(e.target.value as Visibility)}
            >
              <option value="Internal">Internal</option>
              <option value="Confidential" disabled={!isConfidential}>
                Confidential{!isConfidential ? ' (Confidential clearance required)' : ''}
              </option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-ws-600 mb-1">This reverses (optional)</label>
            <select className={`${selectClass} w-full`} value={reverses} onChange={(e) => setReverses(e.target.value)}>
              <option value="">None</option>
              {decisions.filter((d) => d.processed && d.status === 'Approved').map((d) => (
                <option key={d.decision_id} value={d.decision_id}>
                  {d.decision_id} · {d.decision_type} ({d.program_id})
                </option>
              ))}
            </select>
          </div>
        </div>

        {interpretation && (
          <div className="space-y-3 rounded-lg border border-ws-200 bg-ws-50 p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-ws-600">
                AI Interpretation · <span className="text-brand-700 capitalize">{interpretation.interpretation.source ?? 'server'}</span>
              </p>
              <span className="rounded-full bg-brand-100 px-2 py-0.5 text-xs font-medium text-brand-700">
                Confidence: {Math.round(interpretation.interpretation.confidence * 100)}%
              </span>
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              {interpretation.interpretation.decision_type && (
                <span className="rounded bg-white px-2 py-1 border border-ws-200 text-ws-700">
                  Type: <strong>{interpretation.interpretation.decision_type}</strong>
                </span>
              )}
              {interpretation.interpretation.program_id && (
                <span className="rounded bg-white px-2 py-1 border border-ws-200 text-ws-700">
                  Program: <strong>{interpretation.interpretation.program_id}</strong>
                </span>
              )}
              {interpretation.interpretation.root_work_id && (
                <span className="rounded bg-white px-2 py-1 border border-ws-200 text-ws-700">
                  Root: <strong>{interpretation.interpretation.root_work_id}</strong>
                </span>
              )}
            </div>

            {interpretation.status === 'needs_clarification' && (
              <div className="space-y-3 pt-2 border-t border-ws-200">
                <p className="text-xs font-medium text-warning-700">
                  {interpretation.questions.join(' ') || `Please resolve missing fields: ${interpretation.interpretation.missing.join(', ')}`}
                </p>

                {(missing.has('program_id') || !program) && (
                  <div>
                    <label className="block text-xs font-medium text-ws-600 mb-1">Target Program</label>
                    <select className={`${selectClass} w-full`} value={program} onChange={(e) => { setProgram(e.target.value); setRoot('') }}>
                      <option value="">Choose program…</option>
                      {(org?.programs ?? []).map((p) => <option key={p.program_id} value={p.program_id}>{p.program_id}</option>)}
                    </select>
                  </div>
                )}

                {(missing.has('root_work_id') || !root) && (
                  <div>
                    <label className="block text-xs font-medium text-ws-600 mb-1">Root Work Item</label>
                    <select className={`${selectClass} w-full`} value={root} onChange={(e) => setRoot(e.target.value)} disabled={!program}>
                      <option value="">{program ? 'Choose root work item…' : 'Select a program first'}</option>
                      {graph?.nodes.map((node) => (
                        <option key={node.work_id} value={node.work_id} disabled={node.restricted}>
                          {node.restricted ? 'Restricted' : `${node.work_id} · ${node.deliverable ?? 'Work item'}`}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {(missing.has('decision_type') || !type) && (
                  <div>
                    <label className="block text-xs font-medium text-ws-600 mb-1">Decision Type</label>
                    <select className={`${selectClass} w-full`} value={type} onChange={(e) => setType(e.target.value as DecisionType)}>
                      <option value="">Choose decision type…</option>
                      {types.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {graph && graph.nodes.length > 0 && (
          <div className="rounded-lg border border-ws-200 bg-white p-3 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-ws-600">
                Program {program} Graph · Click node to set root
              </p>
              {root && (
                <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[11px] font-semibold text-brand-800">
                  Blast radius: {simulatedBlast.length} {simulatedBlast.length === 1 ? 'item' : 'items'}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
              {graph.nodes.map((node) => {
                const impact = simulatedBlast.find((i) => i.work_id === node.work_id)
                const isRoot = root === node.work_id
                return (
                  <button
                    key={node.work_id}
                    type="button"
                    disabled={node.restricted}
                    onClick={() => setRoot(node.work_id)}
                    className={`rounded-md border px-2 py-1 text-left text-[11px] transition-all ${
                      isRoot
                        ? 'border-brand-600 bg-brand-50 text-brand-900 font-semibold ring-1 ring-brand-500'
                        : impact
                        ? 'border-blue-300 bg-blue-50/60 text-blue-900'
                        : 'border-ws-200 bg-ws-50 text-ws-700 hover:border-ws-300'
                    } ${node.restricted ? 'opacity-40 cursor-not-allowed' : ''}`}
                    title={node.restricted ? 'Restricted' : (node.deliverable ?? node.work_id)}
                  >
                    <span className="font-semibold">{node.restricted ? 'Restricted' : node.work_id}</span>
                    {impact && !isRoot && (
                      <span className="ml-1 text-[10px] text-blue-700">({impact.kind})</span>
                    )}
                  </button>
                )
              })}
            </div>
            {root && simulatedBlast.length > 0 && (
              <div className="pt-2 border-t border-ws-100 text-[11px] text-ws-600 space-y-1">
                <div className="flex flex-wrap gap-3">
                  <span>
                    Direct: <strong>{simulatedBlast.filter((i) => i.kind === 'direct').length}</strong>
                  </span>
                  <span>
                    Indirect: <strong>{simulatedBlast.filter((i) => i.kind === 'indirect').length}</strong>
                  </span>
                  <span>
                    Teams:{' '}
                    <strong>
                      {[...new Set(simulatedBlast.map((i) => graph.nodes.find((n) => n.work_id === i.work_id)?.team).filter(Boolean))].join(', ')}
                    </strong>
                  </span>
                </div>
                <p>
                  Expected notification recipients:{' '}
                  <strong className="text-ws-900">
                    {[...new Set(simulatedBlast.filter((i) => i.notify_owner).map((i) => i.owner_id))].join(', ') || 'None'}
                  </strong>
                </p>
              </div>
            )}
          </div>
        )}

        {message && <p role="alert" className="whitespace-pre-line text-sm text-danger-700">{message}</p>}

        <p className="text-xs text-ws-500">
          Saving creates a Draft. Nothing is analysed, committed, or sent to recipients until it is approved.
        </p>
      </div>
    </Drawer>
  )
}

const DecisionWorkflowDrawer: React.FC<{ id: string | null; onClose: () => void; onNavigate: (id: string) => void }> = ({ id, onClose, onNavigate }) => {
  const navigate = useNavigate()
  const { data: detail, error, isLoading, mutate } = useDecision(id)
  const { user, employees, byId } = useSession()
  const [tab, setTab] = useState('Overview')
  const [confirm, setConfirm] = useState<'approve' | 'reverse' | 'process' | 'delete' | null>(null)
  const [actionBusy, setActionBusy] = useState(false)
  const [reason, setReason] = useState('')
  const [previewOpen, setPreviewOpen] = useState(false)
  const { data: preview } = usePreview(id, previewOpen || tab === 'Impact' || detail?.decision.status === 'Draft')
  const { data: audit = [] } = useAudit({ decision_id: tab === 'Audit' ? id ?? undefined : undefined, limit: 200 })
  const canManage = detail ? decisionActions(detail, {
    user,
    employees,
    byId,
    clearance: user?.clearance ?? null,
    isManager: user?.role === 'Manager',
    directReports: employees.filter((employee) => employee.manager_id === user?.employee_id),
    isConfidential: user?.clearance === 'Confidential',
  }) : null
  const canAck = Boolean(canManage && (canManage.approve || canManage.process || canManage.reverse))
  const { data: acknowledgements = [] } = useAcknowledgements(id, tab === 'Pending acknowledgements' && canAck)
  const { data: explanation, error: explainErrorResult, isLoading: explaining, trigger: explain } = useExplain(tab === 'Explain' ? id : null)
  const { approve, processDecision, reverse, removeDecision } = useRippleActions()
  const toast = useRippleToast()

  useEffect(() => {
    setTab('Overview')
    setConfirm(null)
    setReason('')
    setPreviewOpen(false)
  }, [id])

  const detailDecision = detail?.decision

  const confirmAction = async () => {
    if (!id || !confirm || actionBusy) return
    setActionBusy(true)
    try {
      if (confirm === 'approve') {
        const result = await approve(id)
        const notifs = result.notifications ?? []
        toast.success(
          'Decision approved',
          `${notifs.length} notifications created · ${notifs.filter((n) => Boolean(n.content?.redacted)).length} redacted`
        )
        await mutate(result, { revalidate: false })
        setTab('Impact')
      } else if (confirm === 'process') {
        const result = await processDecision(id)
        toast.success('Decision processed', 'Impacts computed and notifications created.')
        await mutate(result, { revalidate: false })
        setTab('Impact')
      } else if (confirm === 'delete') {
        await removeDecision(id)
        toast.success('Decision removed', `${id} and its notifications were deleted.`)
        setConfirm(null)
        onClose()
        return
      } else {
        const result = await reverse(id, reason || undefined)
        toast.success('Decision reversed', `Reversal decision ${result.decision.decision_id} created.`)
        await mutate()
      }
      setConfirm(null)
    } catch (e) {
      toast.error('Action failed', explainError(e instanceof ApiError ? e : new Error(String(e))))
    } finally {
      setActionBusy(false)
    }
  }

  const tabs = [
    'Overview',
    'Impact',
    'Excluded',
    'Recipients & actions',
    ...(canAck ? ['Pending acknowledgements'] : []),
    'Review items',
    'Audit',
    'Explain',
  ]

  const isDraft = detailDecision?.status === 'Draft'
  const displayImpacts: ImpactItem[] = isDraft ? (preview?.impact ?? []) : (detail?.impact ?? [])
  const displayExcluded = isDraft ? (preview?.excluded ?? []) : (detail?.excluded ?? [])
  const displayNotifications = detail?.notifications ?? []
  const displayAudit: AuditEvent[] = (detail?.audit_events && detail.audit_events.length > 0) ? detail.audit_events : audit

  return (
    <Drawer
      open={Boolean(id)}
      onClose={onClose}
      title={detailDecision?.decision_id ?? 'Decision'}
      subtitle={detailDecision ? `${detailDecision.decision_type} · Program ${detailDecision.program_id}` : undefined}
      width="max-w-3xl"
    >
      {isLoading ? (
        <p className="py-10 text-center text-sm text-ws-500">Loading decision…</p>
      ) : error ? (
        <p role="alert" className="p-4 text-sm text-danger-700">{error.message}</p>
      ) : detail ? (
        <div className="space-y-5">
          {/* Header Metadata Badge Row */}
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge>{detail.decision.status}</StatusBadge>
            <ClearanceBadge clearance={detail.decision.visibility} />
            <span className="text-xs text-ws-500">
              {detail.decision.processed ? 'Processed' : 'Unprocessed'} · {detail.decision.timestamp}
            </span>
          </div>

          {/* Server Note Banner */}
          {detail.note && (
            <div className="rounded-lg border border-brand-200 bg-brand-50/50 px-3 py-2 text-sm text-brand-900">
              {detail.note}
            </div>
          )}

          {/* Action Bar */}
          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-ws-100">
            {canManage?.preview && (
              <Button size="sm" variant="secondary" onClick={() => { setPreviewOpen(true); setTab('Impact') }}>
                Preview impact
              </Button>
            )}
            {canManage?.approve && (
              <Button size="sm" onClick={() => { setPreviewOpen(true); setConfirm('approve') }}>
                Approve
              </Button>
            )}
            {canManage?.process && (
              <Button size="sm" onClick={() => setConfirm('process')}>
                Process
              </Button>
            )}
            {canManage?.reverse && (
              <Button size="sm" variant="danger" onClick={() => setConfirm('reverse')}>
                Reverse
              </Button>
            )}
            {detail.decision.status === 'Approved' && detail.decision.processed && (
              <span title="Revision is not available yet (501)">
                <Button size="sm" variant="secondary" disabled>Revise</Button>
              </span>
            )}
            {detail.decision.decision_id.startsWith('D') && canAck && (
              <Button size="sm" variant="danger" onClick={() => setConfirm('delete')}>
                Remove
              </Button>
            )}
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                onClose()
                navigate(`/impact-explorer?decision=${encodeURIComponent(detail.decision.decision_id)}`)
              }}
            >
              Open Impact Explorer
            </Button>
          </div>

          {/* Lifecycle Stepper indicator */}
          <div className="rounded-lg bg-ws-50 p-3 border border-ws-100">
            <p className="text-xs font-semibold uppercase tracking-wider text-ws-500 mb-1.5">Lifecycle Stage</p>
            <div className="flex items-center gap-2 text-xs">
              <span className={`px-2 py-0.5 rounded font-medium ${detail.decision.status === 'Draft' ? 'bg-brand-600 text-white' : 'bg-ws-200 text-ws-700'}`}>
                1. Draft
              </span>
              <span className="text-ws-400">→</span>
              <span className={`px-2 py-0.5 rounded font-medium ${detail.decision.status === 'Approved' ? 'bg-brand-600 text-white' : 'bg-ws-200 text-ws-700'}`}>
                2. Approved
              </span>
              <span className="text-ws-400">→</span>
              <span className={`px-2 py-0.5 rounded font-medium ${detail.decision.status === 'Reversed' ? 'bg-danger-600 text-white' : 'bg-ws-200 text-ws-700'}`}>
                3. Reversed
              </span>
            </div>
            {detail.reverses && (
              <p className="mt-2 text-xs text-ws-700">
                Reversal of counterpart decision:{' '}
                <button type="button" className="font-semibold text-brand-700 underline" onClick={() => onNavigate(detail.reverses!)}>
                  {detail.reverses}
                </button>
              </p>
            )}
            {detail.reversed_by && (
              <p className="mt-2 text-xs text-ws-700">
                Reversed by counterpart decision:{' '}
                <button type="button" className="font-semibold text-danger-700 underline" onClick={() => onNavigate(detail.reversed_by!)}>
                  {detail.reversed_by}
                </button>
              </p>
            )}
          </div>

          {/* Reversal note / reason prompt */}
          {confirm === 'reverse' && (
            <label className="block text-sm font-medium text-ws-800">
              Reversal reason (optional)
              <textarea
                className="mt-1 w-full rounded-lg border border-ws-200 p-2 text-sm focus:outline-none focus:ring-2 focus:ring-danger-500"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Why is this decision being reversed?"
              />
            </label>
          )}

          {/* Tab Navigation */}
          <Tabs tabs={tabs.map((label) => ({ key: label, label }))} activeKey={tab} onChange={setTab} />

          {/* Tab Contents */}
          <div className="min-h-64 space-y-3 text-sm">
            {tab === 'Overview' && (
              <div className="space-y-3">
                <div className="rounded-lg border border-ws-200 bg-white p-4 space-y-2">
                  <p className="text-xs font-semibold uppercase text-ws-500">Decision Statement</p>
                  <p className="text-sm font-medium text-ws-900 whitespace-pre-wrap">
                    {detail.decision.decision_text === 'Confidential decision' ? <Redacted /> : detail.decision.decision_text}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-lg border border-ws-100 p-3 bg-white">
                    <p className="text-ws-500">Decider</p>
                    <p className="mt-0.5 font-semibold text-ws-800">
                      {detail.decision.decider_id === 'REDACTED' ? <Redacted /> : detail.decision.decider_id}
                    </p>
                  </div>
                  <div className="rounded-lg border border-ws-100 p-3 bg-white">
                    <p className="text-ws-500">Root Work Item</p>
                    <p className="mt-0.5 font-semibold text-ws-800">
                      {detail.decision.root_work_id === 'REDACTED' ? <Redacted /> : detail.decision.root_work_id}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {tab === 'Impact' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ws-600">
                    {isDraft ? 'Preview Impact' : 'Committed Impact Scope'} ({displayImpacts.length} items)
                  </p>
                  {isDraft && (
                    <span className="rounded-full bg-warning-100 px-2 py-0.5 text-xs font-medium text-warning-800">
                      Preview only: nothing was sent
                    </span>
                  )}
                </div>

                {displayImpacts.length === 0 ? (
                  <p className="py-8 text-center text-sm text-ws-500">
                    {isDraft
                      ? 'No impact preview loaded yet. Click "Preview impact" above.'
                      : (detail.note?.includes('Restricted view')
                          ? 'No items in this decision are assigned to you (Rule R4).'
                          : 'No downstream work items impacted.')}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {displayImpacts.map((item) => (
                      <div key={item.work_id} className="rounded-lg border border-ws-200 bg-white p-3 hover:bg-ws-50 transition-colors">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <strong className="font-semibold text-ws-900">{item.work_id}</strong>
                            <span className="rounded-full bg-ws-100 px-2 py-0.5 text-xs capitalize text-ws-700">
                              {item.kind} · depth {item.depth}
                            </span>
                            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${item.work_status === 'Closed' ? 'bg-ws-100 text-ws-600' : 'bg-brand-50 text-brand-700'}`}>
                              {item.work_status}
                            </span>
                          </div>
                          <span
                            className={`text-xs ${item.notify_owner ? 'text-brand-700 font-medium' : 'text-ws-400'}`}
                            title="Closed items are traversed but their owner is not notified (Rule R3)"
                          >
                            {item.notify_owner ? 'Owner notified' : 'Owner not notified (R3)'}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-xs text-ws-600">
                          <span className="font-mono text-ws-500">{item.path.join(' → ')}</span>
                          <span className="text-ws-300">·</span>
                          <span>{item.reason}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'Excluded' && (
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-ws-600">
                  Excluded Work Items ({displayExcluded.length})
                </p>
                {displayExcluded.length === 0 ? (
                  <p className="py-8 text-center text-sm text-ws-500">No excluded work items.</p>
                ) : (
                  <div className="space-y-2">
                    {displayExcluded.map((item, idx) => (
                      <div key={item.work_id ?? idx} className="rounded-lg border border-ws-200 bg-white p-3">
                        <strong className="text-ws-900">{item.work_id}</strong>
                        <p className="mt-1 text-xs text-ws-600">{item.reason}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'Recipients & actions' && (
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-ws-600">
                  Recipients & Notifications ({displayNotifications.length})
                </p>
                {displayNotifications.length === 0 ? (
                  <p className="py-8 text-center text-sm text-ws-500">
                    {detail.decision.visibility === 'Confidential' && user?.clearance !== 'Confidential' && detail.decision.decider_id !== user?.employee_id
                      ? 'Notification records are restricted by Rule R4. Only the decider, their manager, or assigned recipients can view their notices.'
                      : 'No notifications created for this decision.'}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {displayNotifications.map((n) => (
                      <div key={n.notification_id} className="rounded-lg border border-ws-200 bg-white p-3 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-ws-900">
                            Recipient: {n.recipient_id}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <StatusBadge>{n.status}</StatusBadge>
                            <span className="rounded-full bg-ws-100 px-2 py-0.5 text-xs text-ws-700 capitalize">{n.kind}</span>
                            {n.content.redacted && (
                              <span className="rounded-full bg-warning-100 px-2 py-0.5 text-xs font-medium text-warning-800">Redacted</span>
                            )}
                          </div>
                        </div>
                        <p className="text-xs text-ws-700">
                          {n.content.redacted ? (n.content.safe_context ?? 'Confidential decision notification') : n.content.message}
                        </p>
                        {n.content.your_items && n.content.your_items.length > 0 && (
                          <div className="mt-1 pt-1 border-t border-ws-100 text-xs text-ws-500">
                            Assigned work: {n.content.your_items.map((x) => `${x.work_id} (${x.deliverable})`).join(', ')}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'Pending acknowledgements' && (
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-ws-600">
                  Pending Acknowledgements
                </p>
                {acknowledgements.length === 0 ? (
                  <p className="py-8 text-center text-sm text-ws-500">All notifications acknowledged or none pending.</p>
                ) : (
                  <div className="space-y-2">
                    {acknowledgements.map((item, i) => (
                      <pre key={i} className="rounded-lg bg-ws-50 p-3 text-xs overflow-auto border border-ws-200">
                        {JSON.stringify(item, null, 2)}
                      </pre>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'Review items' && (
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-ws-600">
                  Review Queue Items ({detail.review_items?.length ?? 0})
                </p>
                {(!detail.review_items || detail.review_items.length === 0) ? (
                  <p className="py-8 text-center text-sm text-ws-500">No review items open for this decision.</p>
                ) : (
                  <div className="space-y-2">
                    {detail.review_items.map((item) => (
                      <div key={item.review_id} className="rounded-lg border border-ws-200 bg-white p-3">
                        <div className="flex items-center justify-between">
                          <strong className="text-ws-900">{item.review_id}</strong>
                          <span className="rounded-full bg-warning-100 px-2 py-0.5 text-xs font-medium text-warning-800">
                            {item.state}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-ws-600">{item.reason}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'Audit' && (
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-ws-600">
                  Audit History ({displayAudit.length} events)
                </p>
                {displayAudit.length === 0 ? (
                  <p className="py-8 text-center text-sm text-ws-500">No audit events recorded.</p>
                ) : (
                  <div className="space-y-2">
                    {displayAudit.map((event: AuditEvent, i: number) => (
                      <div key={`${event.seq ?? i}-${event.event}-${event.actor ?? ''}`} className="rounded-lg border border-ws-200 bg-white p-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-ws-900">{event.event}</span>
                          <span className="text-ws-500">{event.actor ?? 'System'} · {event.ts ?? ''}</span>
                        </div>
                        {event.detail.redacted === true ? (
                          <div className="mt-1.5"><Redacted /></div>
                        ) : (
                          <pre className="mt-1.5 whitespace-pre-wrap text-[11px] text-ws-600 bg-ws-50 p-2 rounded border border-ws-100">
                            {JSON.stringify(event.detail, null, 2)}
                          </pre>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'Explain' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ws-600">AI Impact Explanation</p>
                  <Button size="sm" variant="secondary" onClick={() => void explain()} loading={explaining}>
                    {explanation ? 'Re-generate explanation' : 'Explain impact'}
                  </Button>
                </div>

                {explainErrorResult && (
                  <p role="alert" className="text-sm text-danger-700">{explainError(explainErrorResult)}</p>
                )}

                {explanation && (
                  <div className="rounded-lg border border-brand-200 bg-brand-50/40 p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-brand-100 px-2 py-0.5 text-xs font-medium text-brand-800 capitalize">
                        Source: {explanation.source ?? 'template'}
                      </span>
                    </div>
                    <p className="text-sm text-ws-800 leading-relaxed">{explanation.text}</p>
                  </div>
                )}
              </div>
            )}
          </div>

          <ConfirmDialog
            open={Boolean(confirm)}
            onClose={() => { if (!actionBusy) setConfirm(null) }}
            onConfirm={confirmAction}
            loading={actionBusy}
            title={
              confirm === 'approve'
                ? 'Approve this decision?'
                : confirm === 'reverse'
                ? 'Reverse this decision?'
                : confirm === 'delete'
                ? 'Remove this decision?'
                : 'Process this decision?'
            }
            message={
              confirm === 'approve'
                ? `The server will approve this draft and create notifications: ${preview?.impact?.length ?? 0} affected work items, ${preview?.recipients?.length ?? 0} recipients (${preview?.notifications?.filter((n) => n.content.redacted).length ?? 0} redacted).`
                : confirm === 'reverse'
                ? 'This creates a reversal decision and reconciles existing notifications.'
                : confirm === 'delete'
                ? `This permanently deletes ${id} and all notifications/impacts generated by it so you can re-run the demo.`
                : 'Process this approved decision and compute its impact records.'
            }
            confirmLabel={confirm === 'reverse' ? 'Reverse' : confirm === 'approve' ? 'Approve' : confirm === 'delete' ? 'Remove' : 'Process'}
            danger={confirm === 'reverse' || confirm === 'delete'}
          />
        </div>
      ) : null}
    </Drawer>
  )
}

export default Decisions
