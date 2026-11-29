import { useRef, useState } from 'react'
import useSWR, { useSWRConfig } from 'swr'
import { api, ApiError, isMockMode, setMockMode } from '@/api/client'
import { useOrgSummary } from '@/state/hooks'
import { useSession } from '@/state/user'
import { parseJuryInput } from '@/lib/jury'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Modal } from '@/components/ui/Modal'
import { useRippleToast } from '@/context/toast'
import type { BenchmarkResult, Issue } from '@/types'

type Operation = { kind: 'import'; file?: File } | { kind: 'replay'; split: 'dev' | 'holdout' | 'all' } | { kind: 'reset' } | { kind: 'benchmark'; split: 'dev' | 'holdout' | 'all' } | { kind: 'jury'; rows: Record<string, unknown>[] }
const inputClass = 'h-9 rounded-lg border border-ws-200 bg-white px-3 text-sm text-ws-800'

export default function AdminPage() {
  const { user } = useSession()
  const { mutate } = useSWRConfig()
  const toast = useRippleToast()
  const { data: health, error: healthError, mutate: reloadHealth } = useSWR('admin-health', () => api.getHealth(), { refreshInterval: 30000 })
  const { data: org } = useOrgSummary()
  const fileRef = useRef<HTMLInputElement>(null)
  const [operation, setOperation] = useState<Operation | null>(null)
  const [confirmText, setConfirmText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [importResult, setImportResult] = useState<{ counts: Record<string, number>; issues: Issue[] } | null>(null)
  const [replayResult, setReplayResult] = useState<{ processed: number; held_drafts: number } | null>(null)
  const [benchmarkResult, setBenchmarkResult] = useState<BenchmarkResult | null>(null)
  const [juryText, setJuryText] = useState('')
  const [juryKeyText, setJuryKeyText] = useState('')
  const [juryResult, setJuryResult] = useState<Record<string, unknown> | null>(null)
  const [replaySplit, setReplaySplit] = useState<'dev' | 'holdout' | 'all'>('all')
  const [benchmarkSplit, setBenchmarkSplit] = useState<'dev' | 'holdout' | 'all'>('dev')
  const [mockMode, setMockModeState] = useState(isMockMode())
  const requiredText = !operation ? '' : operation.kind === 'reset' ? 'RESET' : operation.kind === 'jury' ? 'RUN JURY' : operation.kind === 'replay' && operation.split === 'holdout' || operation.kind === 'benchmark' && operation.split === 'holdout' ? 'HOLDOUT' : 'CONFIRM'
  const benchmarkRows: Array<[string, BenchmarkResult['affected_work']]> = benchmarkResult ? [['Affected work', benchmarkResult.affected_work], ['Recipients', benchmarkResult.recipients]] : []

  const execute = async () => {
    if (!operation || confirmText !== requiredText) return
    setBusy(true); setError('')
    try {
      if (operation.kind === 'import') {
        const result = await api.importWorkbook(operation.file)
        setImportResult({ counts: result.counts, issues: result.issues })
        toast.success('Workbook imported', Object.entries(result.counts).map(([key, value]) => `${key}: ${value}`).join(' · '))
      } else if (operation.kind === 'replay') {
        const result = await api.replay(operation.split)
        setReplayResult(result); toast.success('Replay completed', `${result.processed} processed · ${result.held_drafts} held drafts`)
      } else if (operation.kind === 'reset') {
        await api.reset(); toast.success('System reset', 'Derived decisions and notification state were reset.')
      } else if (operation.kind === 'benchmark') {
        const result = await api.runBenchmark(operation.split)
        setBenchmarkResult(result); toast.success('Benchmark completed', `${result.decisions} decisions · ${result.split}`)
      } else {
        let key: Record<string, Record<string, unknown>> | undefined
        if (juryKeyText.trim()) key = JSON.parse(juryKeyText) as Record<string, Record<string, unknown>>
        const result = await api.runJury({ rows: operation.rows, ...(key ? { key } : {}) })
        setJuryResult(typeof result === 'object' && result !== null ? result as Record<string, unknown> : { result })
        toast.success('Jury run completed')
      }
      await mutate(() => true)
      await reloadHealth()
    } catch (e) {
      const message = e instanceof ApiError ? `${e.status} ${e.code}: ${e.message}` : e instanceof Error ? e.message : String(e)
      setError(message); toast.error('Operation failed', message)
    } finally { setBusy(false); setOperation(null); setConfirmText(''); if (fileRef.current) fileRef.current.value = '' }
  }

  const startJury = () => {
    try { setOperation({ kind: 'jury', rows: parseJuryInput(juryText) }); setConfirmText('') }
    catch (e) { setError(e instanceof Error ? e.message : String(e)) }
  }

  return <div className="mx-auto max-w-[1200px] space-y-5 px-4 py-6 sm:px-6">
    <div><h1 className="text-2xl font-semibold text-ws-900">Admin &amp; Jury</h1><p className="mt-1 text-sm text-ws-500">Explicit controls for importing, replay, reset, benchmark and jury runs.</p><p className="mt-1 text-xs text-ws-500">Signed in as {user?.employee_id}. Admin gating is a UI guard; the backend does not enforce this role boundary.</p></div>
    {error && <p role="alert" className="whitespace-pre-wrap rounded-lg border border-danger-200 bg-danger-50 p-3 text-sm text-danger-700">{error}</p>}
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="space-y-3"><h2 className="font-semibold">Import workbook</h2><p className="text-sm text-ws-500">Use the bundled workbook or choose an .xlsx file.</p><input ref={fileRef} type="file" accept=".xlsx" aria-label="Workbook file" /><Button size="sm" onClick={() => { setOperation({ kind: 'import', file: fileRef.current?.files?.[0] }); setConfirmText('') }}>Import workbook</Button>{importResult && <div><p className="font-medium">Counts</p>{Object.entries(importResult.counts).map(([key, count]) => <p key={key} className="text-sm">{key}: {count}</p>)}<p className="mt-2 font-medium">Issues</p>{importResult.issues.map((issue, i) => <p key={`${issue.code}-${i}`} className="text-xs">{issue.severity} · {issue.code} · {issue.message}</p>)}</div>}</Card>
      <Card className="space-y-3"><h2 className="font-semibold">Replay</h2><p className="text-sm text-ws-500">Default is all. Replay all includes holdout decisions.</p><select className={inputClass} value={replaySplit} onChange={(e) => setReplaySplit(e.target.value as typeof replaySplit)}><option value="all">All</option><option value="dev">Dev</option><option value="holdout">Holdout</option></select><Button size="sm" variant="secondary" onClick={() => { setOperation({ kind: 'replay', split: replaySplit }); setConfirmText('') }}>Confirm replay…</Button>{replayResult && <p className="text-sm">{replayResult.processed} processed · {replayResult.held_drafts} held drafts</p>}</Card>
      <Card className="space-y-3"><h2 className="font-semibold">Reset</h2><p className="text-sm text-ws-500">Clears derived state, decisions and notifications. This action cannot be undone.</p><Button size="sm" variant="danger" onClick={() => { setOperation({ kind: 'reset' }); setConfirmText('') }}>Reset…</Button></Card>
      <Card className="space-y-3"><h2 className="font-semibold">Benchmark</h2><p className="text-sm text-ws-500">Run dev or all. Holdout is final-run only and must be run once.</p><select className={inputClass} value={benchmarkSplit} onChange={(e) => setBenchmarkSplit(e.target.value as typeof benchmarkSplit)}><option value="dev">Dev</option><option value="all">All</option><option value="holdout">Holdout · final-run only</option></select><Button size="sm" variant="secondary" onClick={() => { setOperation({ kind: 'benchmark', split: benchmarkSplit }); setConfirmText('') }}>Run benchmark…</Button>{benchmarkResult && <div className="overflow-x-auto text-sm"><p>{benchmarkResult.split} · {benchmarkResult.decisions} decisions</p><table className="mt-2 w-full text-left"><thead><tr><th>Measure</th><th>Precision</th><th>Recall</th><th>F1</th></tr></thead><tbody>{benchmarkRows.map(([label, score]) => <tr key={label}><td>{label}</td><td>{score.precision}</td><td>{score.recall}</td><td>{score.f1}</td></tr>)}</tbody></table><p>Redaction correct: {benchmarkResult.redaction_correct} · Action status correct: {benchmarkResult.action_status_correct}</p>{benchmarkResult.failures.map((failure) => <p key={failure} className="text-xs text-danger-700">{failure}</p>)}</div>}</Card>
    </div>
    <Card className="space-y-3"><h2 className="font-semibold">Jury runner</h2><p className="text-sm text-ws-500">Run explicit decision rows. The server may create or process records; use a throwaway database for evaluation.</p><textarea className="min-h-28 w-full rounded-lg border border-ws-200 p-3 font-mono text-xs" aria-label="Jury rows as JSON or CSV" placeholder={'[{"decision_id":"..."}] or CSV with a header row'} value={juryText} onChange={(e) => setJuryText(e.target.value)} /><textarea className="min-h-20 w-full rounded-lg border border-ws-200 p-3 font-mono text-xs" aria-label="Optional jury key JSON" placeholder="Optional score key JSON" value={juryKeyText} onChange={(e) => setJuryKeyText(e.target.value)} /><Button size="sm" onClick={startJury}>Run jury…</Button>{juryResult && <div className="space-y-2"><p className="font-medium">Jury response</p><pre className="max-h-80 overflow-auto rounded-lg bg-ws-50 p-3 text-xs">{JSON.stringify(juryResult, null, 2)}</pre>{typeof juryResult.csv === 'string' && <a className="text-sm text-brand-700 underline" href={URL.createObjectURL(new Blob([juryResult.csv], { type: 'text/csv' }))} download="jury-results.csv">Download CSV</a>}</div>}</Card>
    <Card className="space-y-3"><h2 className="font-semibold">System</h2><p className="text-sm">API base: {import.meta.env.VITE_API_URL || (import.meta.env.PROD ? 'Same origin (/api)' : 'http://localhost:8000')}</p><p className="text-sm">Health: {healthError ? `Unavailable: ${healthError.message}` : health?.ok ? 'OK' : 'Loading'}</p><p className="text-sm">Organization: {org?.employees ?? '—'} employees · {org?.work_items ?? '—'} work items · {org?.decisions ?? '—'} decisions</p><Button size="sm" variant="secondary" onClick={() => void reloadHealth()}>Refresh health</Button><label className="ml-3 inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={mockMode} onChange={(e) => { setMockMode(e.target.checked); setMockModeState(e.target.checked); void mutate(() => true) }} />Mock mode</label></Card>
    <Modal open={Boolean(operation)} onClose={() => { if (!busy) { setOperation(null); setConfirmText('') } }} title="Confirm operation" footer={<><Button variant="secondary" disabled={busy} onClick={() => setOperation(null)}>Cancel</Button><Button variant={operation?.kind === 'reset' ? 'danger' : 'primary'} loading={busy} disabled={confirmText !== requiredText} onClick={() => void execute()}>Confirm</Button></>}><div className="space-y-3"><p className="text-sm">{operation?.kind === 'replay' ? `Replay ${operation.split}. All includes holdout decisions.` : operation?.kind === 'benchmark' && operation.split === 'holdout' ? 'Final-run only — it must be run once.' : operation?.kind === 'reset' ? 'This clears derived state, decisions and notifications.' : operation?.kind === 'jury' ? `${operation.rows.length} jury rows may create or process decision records.` : 'This operation changes backend data.'}</p><label className="block text-sm">Type <strong>{requiredText}</strong> to continue<input autoFocus className="mt-1 w-full rounded-lg border border-ws-200 px-3 py-2" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} /></label></div></Modal>
  </div>
}
