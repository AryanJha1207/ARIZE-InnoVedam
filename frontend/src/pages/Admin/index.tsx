import { useState, useRef, useId } from 'react'
import { Page } from '@/components/common/Page'
import { Card, Stat } from '@/components/common/Card'
import { Button } from '@/components/common/Button'
import { Segmented } from '@/components/common/Segmented'
import { Dialog } from '@/components/common/Dialog'
import { ErrorBanner } from '@/components/common/ErrorBanner'
import { useToast } from '@/components/common/Toast'
import { useCurrentUser } from '@/state/user'
import { api } from '@/api/client'
import {
  Upload,
  Play,
  RotateCcw,
  BarChart2,
  AlertTriangle,
  AlertCircle,
  FileSpreadsheet,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ShieldAlert,
} from 'lucide-react'
import type { Issue, BenchmarkResult } from '@/types'

type SplitType = 'dev' | 'holdout' | 'all'

interface ImportResultData {
  ok: boolean
  counts: Record<string, number>
  issues: Issue[]
}

interface ReplayResultData {
  processed: number
  held_drafts: number
}

export default function AdminPage() {
  const { user } = useCurrentUser()
  const { success, error } = useToast()

  // Running states
  const [activeOp, setActiveOp] = useState<string | null>(null)
  const isBusy = activeOp !== null

  // Import state
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [importResult, setImportResult] = useState<ImportResultData | null>(null)
  const [importError, setImportError] = useState<string | null>(null)

  // Replay state
  const [replaySplit, setReplaySplit] = useState<SplitType>('dev')
  const [replayResult, setReplayResult] = useState<ReplayResultData | null>(null)
  const [replayError, setReplayError] = useState<string | null>(null)

  // Reset state
  const [showResetDialog, setShowResetDialog] = useState(false)
  const [resetError, setResetError] = useState<string | null>(null)

  // Benchmark state
  const [benchmarkSplit, setBenchmarkSplit] = useState<SplitType>('dev')
  const [benchmarkResult, setBenchmarkResult] = useState<BenchmarkResult | null>(null)
  const [benchmarkError, setBenchmarkError] = useState<string | null>(null)
  const [showFailures, setShowFailures] = useState(false)

  // Holdout Confirmation Dialog State
  const [pendingHoldoutAction, setPendingHoldoutAction] = useState<'replay' | 'benchmark' | null>(null)
  const [holdoutInputText, setHoldoutInputText] = useState('')
  const [holdoutError, setHoldoutError] = useState<string | null>(null)

  // Unique IDs for accessibility
  const importFileId = useId()
  const holdoutInputId = useId()

  // 1. IMPORT
  const handleImport = async (file?: File) => {
    if (isBusy) return
    setActiveOp('import')
    setImportError(null)
    setImportResult(null)

    try {
      const res = await api.importWorkbook(file)
      setImportResult(res)
      success(
        'Workbook Imported',
        `Imported: ${res.counts.employees || 0} employees, ${res.counts.work_items || 0} items, ${res.counts.decisions || 0} decisions.`
      )
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Import failed'
      setImportError(msg)
      error('Import Failed', msg)
    } finally {
      setActiveOp(null)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  // 2. REPLAY
  const triggerReplay = async (split: SplitType) => {
    setActiveOp('replay')
    setReplayError(null)
    setReplayResult(null)

    try {
      const res = await api.replay(split)
      setReplayResult(res)
      success('Replay Completed', `Processed ${res.processed} decisions · Held ${res.held_drafts} drafts`)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Replay failed'
      setReplayError(msg)
      error('Replay Failed', msg)
    } finally {
      setActiveOp(null)
    }
  }

  const handleReplayClick = () => {
    if (isBusy) return
    if (replaySplit === 'holdout') {
      setPendingHoldoutAction('replay')
      setHoldoutInputText('')
      setHoldoutError(null)
    } else {
      triggerReplay(replaySplit)
    }
  }

  // 3. RESET
  const handleResetConfirm = async () => {
    if (isBusy) return
    setActiveOp('reset')
    setResetError(null)

    try {
      await api.reset()
      setShowResetDialog(false)
      success('System Reset', 'Derived state and test decisions cleared. Baseline org preserved.')
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Reset failed'
      setResetError(msg)
      error('Reset Failed', msg)
    } finally {
      setActiveOp(null)
    }
  }

  // 4. BENCHMARK
  const triggerBenchmark = async (split: SplitType) => {
    setActiveOp('benchmark')
    setBenchmarkError(null)
    setBenchmarkResult(null)

    try {
      const res = await api.runBenchmark(split)
      setBenchmarkResult(res)
      success('Benchmark Finished', `Evaluated ${res.decisions} decisions on ${res.split} split.`)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Benchmark run failed'
      setBenchmarkError(msg)
      error('Benchmark Failed', msg)
    } finally {
      setActiveOp(null)
    }
  }

  const handleBenchmarkClick = () => {
    if (isBusy) return
    if (benchmarkSplit === 'holdout') {
      setPendingHoldoutAction('benchmark')
      setHoldoutInputText('')
      setHoldoutError(null)
    } else {
      triggerBenchmark(benchmarkSplit)
    }
  }

  // Confirm Holdout Execution
  const handleHoldoutConfirm = () => {
    if (holdoutInputText.trim() !== 'HOLDOUT') {
      setHoldoutError('You must type HOLDOUT exactly to proceed.')
      return
    }

    const action = pendingHoldoutAction
    setPendingHoldoutAction(null)
    setHoldoutInputText('')
    setHoldoutError(null)

    if (action === 'replay') {
      triggerReplay('holdout')
    } else if (action === 'benchmark') {
      triggerBenchmark('holdout')
    }
  }

  // Group issues into Blocking & Warnings
  const blockingIssues = importResult?.issues.filter((i) => i.severity === 'blocking') || []
  const warningIssues = importResult?.issues.filter((i) => i.severity === 'warning') || []

  return (
    <Page
      title="Admin & Operations Control"
      subtitle="Demo lifecycle control panel, dataset ingestion, replay orchestration, and ground-truth benchmark suite."
      actions={
        <div className="flex items-center gap-2 text-xs text-ink-muted">
          <span>Active Operator:</span>
          <span className="font-mono font-medium text-ink bg-canvas px-2 py-1 rounded border border-hairline">
            {user?.employee_id || 'E030'} ({user?.role || 'Operations Lead'})
          </span>
        </div>
      }
    >
      <div className="space-y-6">
        {/* SECTION 1: IMPORT WORKBOOK */}
        <Card className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-ink flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-accent" />
                1. Import Workbook
              </h3>
              <p className="text-xs text-ink-muted mt-0.5">
                Ingest workbook sheets. Re-imports wipe derived state (actions, notifications, audit log).
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                id={importFileId}
                aria-label="Upload custom workbook file (.xlsx, .csv)"
                accept=".xlsx,.csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) handleImport(file)
                }}
              />
              <Button
                variant="secondary"
                disabled={isBusy}
                leadingIcon={<Upload className="w-3.5 h-3.5" />}
                onClick={() => fileInputRef.current?.click()}
              >
                Upload File...
              </Button>
              <Button
                variant="primary"
                loading={activeOp === 'import'}
                disabled={isBusy}
                leadingIcon={<FileSpreadsheet className="w-3.5 h-3.5" />}
                onClick={() => handleImport()}
              >
                Import Bundled Workbook
              </Button>
            </div>
          </div>

          {importError && <ErrorBanner error={importError} />}

          {importResult && (
            <div className="pt-2 border-t border-hairline space-y-4">
              <div className="flex items-center gap-2 text-xs font-medium text-green-700">
                <CheckCircle2 className="w-4 h-4" />
                Ingestion complete. Derived state initialized.
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Stat label="Employees" value={importResult.counts.employees || 0} />
                <Stat label="Work Items" value={importResult.counts.work_items || 0} />
                <Stat label="Dependencies" value={importResult.counts.dependencies || 0} />
                <Stat label="Decisions" value={importResult.counts.decisions || 0} />
              </div>

              {/* Blocking issues */}
              {blockingIssues.length > 0 && (
                <div className="rounded-md border border-red-200 bg-red-50/50 p-3 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-red-800">
                    <AlertCircle className="w-4 h-4 text-red-600" />
                    Blocking Issues ({blockingIssues.length})
                  </div>
                  <div className="divide-y divide-red-100 max-h-48 overflow-y-auto">
                    {blockingIssues.map((issue, idx) => (
                      <div key={idx} className="py-1.5 flex items-start justify-between text-xs gap-2">
                        <div className="space-y-0.5">
                          <span className="font-mono text-red-900 font-semibold mr-2">{issue.code}</span>
                          <span className="text-red-700">{issue.message}</span>
                        </div>
                        {issue.ref && <span className="font-mono text-[11px] text-red-800/80">{issue.ref}</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Warning issues */}
              {warningIssues.length > 0 && (
                <div className="rounded-md border border-amber-200 bg-amber-50/50 p-3 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-800">
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    Validation Warnings ({warningIssues.length})
                  </div>
                  <div className="divide-y divide-amber-100 max-h-48 overflow-y-auto">
                    {warningIssues.map((issue, idx) => (
                      <div key={idx} className="py-1.5 flex items-start justify-between text-xs gap-2">
                        <div className="space-y-0.5">
                          <span className="font-mono text-amber-900 font-semibold mr-2">{issue.code}</span>
                          <span className="text-amber-800">{issue.message}</span>
                        </div>
                        {issue.ref && <span className="font-mono text-[11px] text-amber-800/80">{issue.ref}</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </Card>

        {/* SECTION 2: REPLAY */}
        <Card className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-ink flex items-center gap-2">
                <Play className="w-4 h-4 text-accent" />
                2. Replay Workbook Decisions
              </h3>
              <p className="text-xs text-ink-muted mt-0.5">
                Execute historical decisions in sequential timestamp order through the ripple engine.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Segmented
                value={replaySplit}
                onChange={(val) => setReplaySplit(val as SplitType)}
                options={[
                  { value: 'dev', label: 'Dev (48)' },
                  { value: 'holdout', label: 'Holdout (12)' },
                  { value: 'all', label: 'All (60)' },
                ]}
              />
              <Button
                variant="primary"
                loading={activeOp === 'replay'}
                disabled={isBusy}
                leadingIcon={<Play className="w-3.5 h-3.5" />}
                onClick={handleReplayClick}
              >
                Replay
              </Button>
            </div>
          </div>

          {replaySplit === 'holdout' && (
            <div className="flex items-start gap-2.5 p-3 rounded-md bg-amber-50/60 border border-amber-200 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">Holdout Evaluation Partition:</span> The holdout split is reserved for
                final scoring. Replaying it earlier may contaminate evaluation benchmarks. Requires typed confirmation.
              </div>
            </div>
          )}

          {replayError && <ErrorBanner error={replayError} />}

          {replayResult && (
            <div className="pt-2 border-t border-hairline flex items-center gap-4 text-xs">
              <div className="flex items-center gap-2 font-medium text-ink">
                <CheckCircle2 className="w-4 h-4 text-green-600" />
                Replay completed successfully:
              </div>
              <div className="font-mono text-ink">
                Processed <span className="font-semibold text-accent">{replayResult.processed}</span> decisions · Held{' '}
                <span className="font-semibold text-amber-600">{replayResult.held_drafts}</span> drafts
              </div>
            </div>
          )}
        </Card>

        {/* SECTION 3: GROUND-TRUTH BENCHMARK */}
        <Card className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-ink flex items-center gap-2">
                <BarChart2 className="w-4 h-4 text-accent" />
                3. Ground-Truth Benchmark
              </h3>
              <p className="text-xs text-ink-muted mt-0.5">
                Evaluate engine graph traversal, recipient inference, and redaction precision against oracle ground-truth.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Segmented
                value={benchmarkSplit}
                onChange={(val) => setBenchmarkSplit(val as SplitType)}
                options={[
                  { value: 'dev', label: 'Dev split' },
                  { value: 'holdout', label: 'Holdout' },
                  { value: 'all', label: 'All' },
                ]}
              />
              <Button
                variant="primary"
                loading={activeOp === 'benchmark'}
                disabled={isBusy}
                leadingIcon={<BarChart2 className="w-3.5 h-3.5" />}
                onClick={handleBenchmarkClick}
              >
                Run Benchmark
              </Button>
            </div>
          </div>

          {benchmarkSplit === 'holdout' && (
            <div className="flex items-start gap-2.5 p-3 rounded-md bg-amber-50/60 border border-amber-200 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">Holdout Split Caution:</span> Running holdout evaluation records against
                the hidden test set. Requires typed confirmation.
              </div>
            </div>
          )}

          {benchmarkError && <ErrorBanner error={benchmarkError} />}

          {/* Benchmark Results Table */}
          {benchmarkResult && (
            <div className="pt-2 border-t border-hairline space-y-4">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-600" />
                  <span className="font-medium text-ink">
                    Benchmark Evaluation: Split <span className="font-mono font-semibold uppercase">{benchmarkResult.split}</span>
                  </span>
                </div>
                <div className="font-mono text-ink-muted">
                  Decisions Evaluated: <span className="font-semibold text-ink">{benchmarkResult.decisions}</span>
                </div>
              </div>

              {/* Table */}
              <div className="border border-hairline rounded-md overflow-hidden text-xs">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="bg-canvas border-b border-hairline text-left text-ink-muted font-medium">
                      <th className="py-2 px-3">Metric Category</th>
                      <th className="py-2 px-3 text-right">Precision</th>
                      <th className="py-2 px-3 text-right">Recall</th>
                      <th className="py-2 px-3 text-right">F1 Score</th>
                      <th className="py-2 px-3 w-40">F1 Visual</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    <tr>
                      <td className="py-2.5 px-3 font-medium text-ink">Affected Work Items</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {(benchmarkResult.affected_work.precision * 100).toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {(benchmarkResult.affected_work.recall * 100).toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-ink">
                        {(benchmarkResult.affected_work.f1 * 100).toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="w-full bg-hairline rounded-full h-1.5 overflow-hidden">
                          <div
                            className={`h-full ${
                              benchmarkResult.affected_work.f1 === 1.0 ? 'bg-green-600' : 'bg-accent'
                            }`}
                            style={{ width: `${Math.min(benchmarkResult.affected_work.f1 * 100, 100)}%` }}
                          />
                        </div>
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3 font-medium text-ink">Recipient Inference</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {(benchmarkResult.recipients.precision * 100).toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {(benchmarkResult.recipients.recall * 100).toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-ink">
                        {(benchmarkResult.recipients.f1 * 100).toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="w-full bg-hairline rounded-full h-1.5 overflow-hidden">
                          <div
                            className={`h-full ${
                              benchmarkResult.recipients.f1 === 1.0 ? 'bg-green-600' : 'bg-accent'
                            }`}
                            style={{ width: `${Math.min(benchmarkResult.recipients.f1 * 100, 100)}%` }}
                          />
                        </div>
                      </td>
                    </tr>
                    <tr className="bg-canvas/50">
                      <td className="py-2.5 px-3 font-medium text-ink" colSpan={2}>
                        Redaction Accuracy
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-ink" colSpan={2}>
                        {benchmarkResult.redaction_correct} / {benchmarkResult.decisions}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="font-mono text-[11px] text-ink-muted">
                          {((benchmarkResult.redaction_correct / Math.max(benchmarkResult.decisions, 1)) * 100).toFixed(0)}%
                        </span>
                      </td>
                    </tr>
                    <tr className="bg-canvas/50">
                      <td className="py-2.5 px-3 font-medium text-ink" colSpan={2}>
                        Action Status Correct
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-ink" colSpan={2}>
                        {benchmarkResult.action_status_correct} / {benchmarkResult.decisions}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="font-mono text-[11px] text-ink-muted">
                          {((benchmarkResult.action_status_correct / Math.max(benchmarkResult.decisions, 1)) * 100).toFixed(0)}%
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Failures dropdown if any */}
              {benchmarkResult.failures && benchmarkResult.failures.length > 0 && (
                <div className="border border-hairline rounded-md">
                  <button
                    type="button"
                    onClick={() => setShowFailures(!showFailures)}
                    className="w-full px-3 py-2 text-left flex items-center justify-between text-xs font-medium text-ink hover:bg-canvas transition-colors"
                  >
                    <span className="flex items-center gap-1.5">
                      {showFailures ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                      Failures / Discrepancies ({benchmarkResult.failures.length})
                    </span>
                    <span className="text-[11px] text-ink-faint">Click to inspect</span>
                  </button>
                  {showFailures && (
                    <div className="p-3 bg-canvas border-t border-hairline divide-y divide-hairline max-h-48 overflow-y-auto">
                      {benchmarkResult.failures.map((f, i) => (
                        <div key={i} className="py-1 text-xs font-mono text-ink-muted">
                          {f}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </Card>

        {/* SECTION 4: RESET STATE (DANGER) */}
        <Card className="border-red-200 bg-red-50/10 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-red-900 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-red-600" />
                4. Reset Mutable State
              </h3>
              <p className="text-xs text-red-700/80 mt-0.5">
                Clears computed ripples, generated action notifications, and demo decisions while preserving base org structures.
              </p>
            </div>
            <Button
              variant="danger"
              disabled={isBusy}
              leadingIcon={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={() => {
                setResetError(null)
                setShowResetDialog(true)
              }}
            >
              Reset Mutable State...
            </Button>
          </div>
          {resetError && <ErrorBanner error={resetError} />}
        </Card>
      </div>

      {/* HOLDOUT CONFIRMATION DIALOG */}
      <Dialog
        open={pendingHoldoutAction !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPendingHoldoutAction(null)
            setHoldoutInputText('')
            setHoldoutError(null)
          }
        }}
        title="Confirm Holdout Execution"
        description="The holdout split is reserved for the final benchmark run. Replaying or benchmarking it early risks test set contamination."
        confirmText="Execute Holdout Run"
        cancelText="Cancel"
        destructive={true}
        onConfirm={handleHoldoutConfirm}
      >
        <div className="space-y-4 py-2">
          <div className="p-3 rounded-md bg-amber-50 border border-amber-200 text-xs text-amber-900">
            To proceed, type <span className="font-mono font-bold text-ink">HOLDOUT</span> below:
          </div>
          <div>
            <label htmlFor={holdoutInputId} className="block text-xs font-medium text-ink-muted mb-1">
              Confirmation Input
            </label>
            <input
              id={holdoutInputId}
              type="text"
              value={holdoutInputText}
              onChange={(e) => {
                setHoldoutInputText(e.target.value)
                setHoldoutError(null)
              }}
              placeholder="HOLDOUT"
              className="w-full px-3 py-1.5 text-xs font-mono border border-hairline rounded-md bg-surface text-ink focus:outline-none focus:ring-2 focus:ring-accent"
              autoFocus
            />
          </div>
          {holdoutError && <p className="text-xs text-red-600">{holdoutError}</p>}
        </div>
      </Dialog>

      {/* RESET CONFIRMATION DIALOG */}
      <Dialog
        open={showResetDialog}
        onOpenChange={(open) => setShowResetDialog(open)}
        title="Reset Derived State"
        description="This will clear all computed impact graph ripples, dispatched notifications, review items, and UI-created decisions."
        confirmText="Clear & Reset State"
        cancelText="Cancel"
        destructive={true}
        loading={activeOp === 'reset'}
        onConfirm={handleResetConfirm}
      >
        <div className="space-y-3 py-2 text-xs text-ink-muted">
          <div className="rounded-md bg-canvas border border-hairline p-3 space-y-1.5">
            <div className="font-medium text-ink">What is cleared:</div>
            <ul className="list-disc list-inside space-y-0.5 text-ink-muted">
              <li>All derived impact propagation trees</li>
              <li>Generated action notifications and status transitions</li>
              <li>UI-created draft decisions and pending reviews</li>
              <li>Audit event trail and sequence numbering</li>
            </ul>
          </div>
          <div className="rounded-md bg-canvas border border-hairline p-3 space-y-1.5">
            <div className="font-medium text-ink">What is preserved:</div>
            <ul className="list-disc list-inside space-y-0.5 text-ink-muted">
              <li>Imported baseline organizational hierarchy (30 employees)</li>
              <li>Program graph topologies (12 programs, 120 work items)</li>
            </ul>
          </div>
        </div>
      </Dialog>
    </Page>
  )
}
