import React, { useEffect, useMemo, useState } from 'react'
import { api, ApiError } from '@/api/client'
import { useDecisions } from '@/state/hooks'
import { useSession } from '@/state/user'
import { canActOnDecision, canSeeAdmin } from '@/lib/roles'
import { Button } from '@/components/ui/Button'
import { Redacted } from '@/components/ui/Redacted'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { useRippleToast } from '@/context/toast'
import type { DecisionDetail } from '@/types'

const AccessControl: React.FC = () => {
  const { user, employees, directReports, byId } = useSession()
  const { data: decisions = [] } = useDecisions()
  const [tab, setTab] = useState('My access')
  const [decisionId, setDecisionId] = useState('')
  const [viewerId, setViewerId] = useState('')
  const [viewerDetail, setViewerDetail] = useState<DecisionDetail | null>(null)
  const [deciderDetail, setDeciderDetail] = useState<DecisionDetail | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const toast = useRippleToast()
  const previewAllowed = user?.clearance === 'Confidential' || user?.role === 'Manager'
  const selectedDecision = decisions.find((d) => d.decision_id === decisionId)
  const teams = useMemo(() => [...new Set(employees.map((employee) => employee.team))].sort(), [employees])

  useEffect(() => { setViewerDetail(null); setDeciderDetail(null); setError('') }, [decisionId, viewerId])
  const runPreview = async () => {
    if (!decisionId || !viewerId || !selectedDecision) return
    setBusy(true); setError('')
    try {
      const deciderId = selectedDecision.decider_id
      const [asViewer, asDecider] = await Promise.all([
        api.getDecision(decisionId, { asUser: viewerId }),
        api.getDecision(decisionId, { asUser: deciderId === 'REDACTED' ? user?.employee_id : deciderId }),
      ])
      setViewerDetail(asViewer); setDeciderDetail(asDecider)
    } catch (e) { const message = e instanceof ApiError ? e.message : String(e); setError(message); toast.error('Access preview failed', message) }
    finally { setBusy(false) }
  }

  return <div className="mx-auto max-w-[1200px] space-y-5 px-4 py-6 sm:px-6">
    <div><h1 className="text-2xl font-semibold text-ws-900">Access &amp; Clearance</h1><p className="mt-1 text-sm text-ws-500">This page explains the access rules enforced by the backend.</p></div>
    <div className="flex flex-wrap gap-2 border-b border-ws-200">{['My access', 'Clearance model', 'Access Preview'].map((name) => <button key={name} onClick={() => setTab(name)} className={`border-b-2 px-3 py-2 text-sm ${tab === name ? 'border-brand-600 font-semibold text-brand-700' : 'border-transparent text-ws-500'}`}>{name}</button>)}</div>
    {tab === 'My access' && user && <div className="grid gap-4 lg:grid-cols-2"><section className="space-y-3 rounded-xl border border-ws-200 bg-white p-5"><h2 className="font-semibold">Your session</h2><p>Employee: <strong>{user.employee_id}</strong></p><p>Team: {user.team}</p><p>Role: {user.role}</p><p>Clearance: <StatusBadge>{user.clearance}</StatusBadge></p><p>Manager: {user.manager_id ? byId[user.manager_id]?.employee_id ?? user.manager_id : 'None returned'}</p><p>Direct reports: {directReports.map((employee) => employee.employee_id).join(', ') || 'None'}</p></section><section className="space-y-3 rounded-xl border border-ws-200 bg-white p-5"><h2 className="font-semibold">What this session can do</h2><p>{canActOnDecision({ decision_id: '', timestamp: '', program_id: '', decision_type: '', status: 'Draft', visibility: 'Internal', root_work_id: '', decider_id: user.employee_id, reverses_id: null, processed: false, text: '' }, { user, employees, byId, clearance: user.clearance, isManager: user.role === 'Manager', directReports, isConfidential: user.clearance === 'Confidential' }) ? 'Can act on drafts where you are the decider.' : 'No decision action rights are implied by your role alone.'}</p><p>{canSeeAdmin({ user, employees, byId, clearance: user.clearance, isManager: user.role === 'Manager', directReports, isConfidential: user.clearance === 'Confidential' }) ? 'Admin tools are visible in this UI.' : 'Admin tools are not visible in this UI.'}</p><p className="rounded-lg bg-ws-50 p-3 text-sm">R4: Internal clearance sees Internal decision content. Confidential content is shown only to a Confidential viewer; restricted values remain masked by the server.</p></section></div>}
    {tab === 'Clearance model' && <div className="grid gap-4 lg:grid-cols-2"><section className="rounded-xl border border-ws-200 bg-white p-5"><h2 className="mb-3 font-semibold">Employees by clearance</h2>{(['Internal', 'Confidential'] as const).map((level) => <p key={level} className="flex justify-between border-b border-ws-100 py-2 text-sm"><span>{level}</span><strong>{employees.filter((e) => e.clearance === level).length}</strong></p>)}</section><section className="rounded-xl border border-ws-200 bg-white p-5"><h2 className="mb-3 font-semibold">Teams by clearance</h2>{teams.map((team) => <div key={team} className="flex justify-between border-b border-ws-100 py-2 text-sm"><span>{team}</span><span>{employees.filter((e) => e.team === team && e.clearance === 'Internal').length} Internal · {employees.filter((e) => e.team === team && e.clearance === 'Confidential').length} Confidential</span></div>)}</section><p className="rounded-xl border border-ws-200 bg-white p-5 text-sm lg:col-span-2">Internal is the baseline clearance. Confidential decisions and their underlying text, decider, root work item, impact, recipient and audit content are restricted for Internal viewers. Restricted fields render as placeholders and are never reconstructed in the browser.</p></div>}
    {tab === 'Access Preview' && <section className="space-y-4 rounded-xl border border-ws-200 bg-white p-5"><h2 className="font-semibold">Compare server views</h2>{!previewAllowed ? <p className="text-sm text-ws-500">Access Preview is available to Confidential users and managers.</p> : <><p className="text-sm text-ws-500">Uses the demo sign-in header; the server decides what is shown.</p><div className="flex flex-wrap gap-2"><select aria-label="Decision" className="h-9 rounded-lg border border-ws-200 px-3 text-sm" value={decisionId} onChange={(e) => setDecisionId(e.target.value)}><option value="">Choose a decision</option>{decisions.map((decision) => <option key={decision.decision_id}>{decision.decision_id}</option>)}</select><select aria-label="Viewer" className="h-9 rounded-lg border border-ws-200 px-3 text-sm" value={viewerId} onChange={(e) => setViewerId(e.target.value)}><option value="">Choose a viewer</option>{employees.map((employee) => <option key={employee.employee_id} value={employee.employee_id}>{employee.employee_id} · {employee.clearance} · {employee.team}</option>)}</select><Button onClick={runPreview} loading={busy} disabled={!decisionId || !viewerId}>Compare views</Button></div>{error && <p role="alert" className="text-sm text-danger-700">{error}</p>}<div className="grid gap-4 lg:grid-cols-2">{([[`Viewer ${viewerId || '—'}`, viewerDetail], ['Decider view', deciderDetail]] as [string, DecisionDetail | null][]).map(([label, detail]) => <div key={String(label)} className="space-y-2 rounded-lg border border-ws-200 p-4"><h3 className="font-medium">{label}</h3>{detail ? <><p>{detail.decision.decision_text === 'Confidential decision' ? <Redacted /> : detail.decision.decision_text}</p><p>{detail.impact.length} visible impact rows · {detail.notifications.length} visible notifications</p>{detail.impact.map((item) => <p key={item.work_id} className="text-xs">{item.work_id} · {item.kind} · {item.work_status}</p>)}</> : <p className="text-sm text-ws-500">Run a comparison to load the server response.</p>}</div>)}</div></>}</section>}
  </div>
}

export default AccessControl
