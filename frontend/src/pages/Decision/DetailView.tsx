import { useState, useMemo, useEffect } from 'react'
import { useNavigate } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowLeft,
  Lock,
  FileText,
  PauseCircle,
  Eye,
  CheckCircle,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react'
import { StatusBadge } from '@/components/common/StatusBadge'
import { ClearanceBadge } from '@/components/common/ClearanceBadge'
import { Redacted } from '@/components/common/ClearanceBadge'
import { Timestamp } from '@/components/common/Timestamp'
import { Button } from '@/components/common/Button'
import { SkeletonBlock } from '@/components/common/Loading'
import { EmptyState } from '@/components/common/EmptyState'
import { Dialog } from '@/components/common/Dialog'
import { ErrorBanner } from '@/components/common/ErrorBanner'
import { Tooltip } from '@/components/common/Tooltip'
import { useToast } from '@/components/common/Toast'
import { useCurrentUser } from '@/state/user'
import { useDecision } from '@/state/hooks'
import { api, ApiError, endpoints } from '@/api/client'
import { mutate } from 'swr'
import { LifecycleStepper } from './LifecycleStepper'
import { ResultsView } from './ResultsView'
import { ExplainPanel } from './ExplainPanel'
import type { DecisionDetail, ExplainResponse } from '@/types'

interface DecisionDetailViewProps {
  id?: string | null
  onBack?: () => void
  isMobile?: boolean
}

export const DecisionDetailView: React.FC<DecisionDetailViewProps> = ({ id, onBack, isMobile }) => {
  const navigate = useNavigate()
  const { user, employees } = useCurrentUser()
  const { toast } = useToast()

  // SWR hook for current decision
  const { data: detail, error: fetchError, isLoading } = useDecision(id)

  // Local state for modals & panels
  const [previewData, setPreviewData] = useState<DecisionDetail | null>(null)
  const [loadingPreview, setLoadingPreview] = useState(false)
  const [showPreview, setShowPreview] = useState(false)

  const [explainData, setExplainData] = useState<ExplainResponse | null>(null)
  const [loadingExplain, setLoadingExplain] = useState(false)
  const [showExplain, setShowExplain] = useState(false)

  const [approveDialogOpen, setApproveDialogOpen] = useState(false)
  const [approving, setApproving] = useState(false)

  const [reverseDialogOpen, setReverseDialogOpen] = useState(false)
  const [reversing, setReversing] = useState(false)
  const [reverseReason, setReverseReason] = useState('')

  const [actionError, setActionError] = useState<ApiError | Error | null>(null)

  const d = detail?.decision

  // Check approval authorization: decider OR decider's manager
  const deciderEmployee = useMemo(() => {
    if (!d || d.decider_id === 'REDACTED') return null
    return employees.find((e) => e.employee_id === d.decider_id)
  }, [d, employees])

  const canApproveOrReverse = useMemo(() => {
    if (!user || !d) return false
    if (d.decider_id === 'REDACTED') return false
    const isDecider = user.employee_id === d.decider_id
    const isManager = deciderEmployee ? user.employee_id === deciderEmployee.manager_id : false
    return isDecider || isManager
  }, [user, d, deciderEmployee])

  const approvalDisabledReason = useMemo(() => {
    if (d?.status !== 'Draft') return 'Only draft decisions can be approved.'
    if (!canApproveOrReverse) {
      const decider = d?.decider_id || 'the decider'
      return `Only ${decider} or their manager can approve this decision.`
    }
    return null
  }, [d, canApproveOrReverse])

  const reverseDisabledReason = useMemo(() => {
    if (d?.status !== 'Approved') return 'Only approved decisions can be reversed.'
    if (!canApproveOrReverse) {
      const decider = d?.decider_id || 'the decider'
      return `Only ${decider} or their manager can reverse this decision.`
    }
    return null
  }, [d, canApproveOrReverse])

  // Clear preview and explain when id changes
  useEffect(() => {
    setPreviewData(null)
    setShowPreview(false)
    setExplainData(null)
    setShowExplain(false)
    setActionError(null)
  }, [id])

  if (!id) {
    return (
      <div className="h-full flex items-center justify-center p-8 bg-canvas/30">
        <EmptyState
          icon={FileText}
          title="Select a decision"
          body="Choose a decision from the left panel to inspect impacted work, recipients, and governance state."
        />
      </div>
    )
  }

  // Handle What-If Preview Impact
  const handlePreview = async () => {
    if (!id) return
    setLoadingPreview(true)
    setActionError(null)
    try {
      const p = await api.previewDecision(id)
      setPreviewData(p)
      setShowPreview(true)
    } catch (err: unknown) {
      setActionError(err instanceof ApiError ? err : new Error(String(err)))
    } finally {
      setLoadingPreview(false)
    }
  }

  // Handle Explain Decision
  const handleExplain = async () => {
    if (!id) return
    if (showExplain && explainData) {
      setShowExplain(false)
      return
    }
    setLoadingExplain(true)
    setActionError(null)
    try {
      const exp = await api.explainDecision(id)
      setExplainData(exp)
      setShowExplain(true)
    } catch (err: unknown) {
      setActionError(err instanceof ApiError ? err : new Error(String(err)))
    } finally {
      setLoadingExplain(false)
    }
  }

  // Handle Approve Decision
  const handleApprove = async () => {
    if (!id) return
    setApproving(true)
    setActionError(null)
    try {
      const updated = await api.approveDecision(id)
      setApproveDialogOpen(false)
      toast({
        type: 'success',
        title: `Approved · ${updated.recipients?.length || 0} recipients notified`,
        message: 'Impact analysis committed and downstream actions dispatched.',
      })
      // Revalidate cache for this decision, decisions list, and dashboard
      mutate((key) => Array.isArray(key) && key[0] === endpoints.decisions, undefined, { revalidate: true })
      mutate((key) => Array.isArray(key) && key[0] === endpoints.decisionDetail(id), updated, { revalidate: false })
      mutate((key) => Array.isArray(key) && key[0] === endpoints.dashboard, undefined, { revalidate: true })
      mutate((key) => Array.isArray(key) && key[0] === endpoints.notifications, undefined, { revalidate: true })
    } catch (err: unknown) {
      setActionError(err instanceof ApiError ? err : new Error(String(err)))
    } finally {
      setApproving(false)
    }
  }

  // Handle Reverse Decision
  const handleReverse = async () => {
    if (!id) return
    setReversing(true)
    setActionError(null)
    try {
      const rev = await api.reverseDecision(id, reverseReason)
      setReverseDialogOpen(false)
      const newRevId = rev.decision.decision_id || 'B010'
      toast({
        type: 'success',
        title: `Reversal ${newRevId} created`,
        message: 'Prior actions reconciled; corrections dispatched.',
      })
      // Revalidate all affected keys
      mutate(() => true, undefined, { revalidate: true })
      // Navigate to new reversal
      navigate(`/decisions/${newRevId}`)
    } catch (err: unknown) {
      setActionError(err instanceof ApiError ? err : new Error(String(err)))
    } finally {
      setReversing(false)
    }
  }

  const isRestricted = d?.decision_text === 'Confidential decision' || d?.decider_id === 'REDACTED'
  const isDraft = d?.status === 'Draft'
  const isApproved = d?.status === 'Approved'
  const isReversed = d?.status === 'Reversed'

  return (
    <div className="h-full flex flex-col min-w-0 bg-canvas overflow-hidden">
      {/* STICKY ACTION BAR */}
      <div className="h-14 border-b border-border bg-surface px-6 flex items-center justify-between shrink-0 z-20">
        <div className="flex items-center gap-2">
          {isMobile && onBack && (
            <Button
              size="sm"
              variant="ghost"
              onClick={onBack}
              leadingIcon={<ArrowLeft className="w-4 h-4" />}
            >
              Back
            </Button>
          )}

          {/* Explain Ghost Button */}
          <Button
            size="sm"
            variant="ghost"
            loading={loadingExplain}
            onClick={handleExplain}
            leadingIcon={<Sparkles className="w-3.5 h-3.5 text-accent" />}
          >
            Explain
          </Button>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2.5">
          {/* What-If Preview Impact (Allowed for Drafts) */}
          {isDraft && (
            <div className="flex flex-col items-end">
              <Button
                size="sm"
                variant="secondary"
                loading={loadingPreview}
                onClick={handlePreview}
                leadingIcon={<Eye className="w-3.5 h-3.5 text-ink-muted" />}
              >
                Preview impact
              </Button>
              <span className="text-[10px] text-ink-muted mr-1 mt-0.5">What-if. Nothing is sent.</span>
            </div>
          )}

          {/* Approve Button */}
          {isDraft && (
            <Tooltip content={approvalDisabledReason || 'Approve and dispatch notifications'}>
              <div>
                <Button
                  size="md"
                  variant="primary"
                  disabled={!!approvalDisabledReason}
                  onClick={() => setApproveDialogOpen(true)}
                  leadingIcon={<CheckCircle className="w-3.5 h-3.5" />}
                >
                  Approve decision
                </Button>
              </div>
            </Tooltip>
          )}

          {/* Reverse Button (Enabled for Approved + processed decisions when decider/manager) */}
          {isApproved && (
            <Tooltip content={reverseDisabledReason || 'Reverse this decision and reconcile actions'}>
              <div>
                <Button
                  size="md"
                  variant="danger"
                  disabled={!!reverseDisabledReason}
                  onClick={() => setReverseDialogOpen(true)}
                  leadingIcon={<RotateCcw className="w-3.5 h-3.5" />}
                >
                  Reverse decision
                </Button>
              </div>
            </Tooltip>
          )}
        </div>
      </div>

      {/* SCROLLABLE MAIN PANE */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* Error Banner */}
        {actionError && <ErrorBanner error={actionError} onRetry={() => setActionError(null)} />}

        {/* Collapsible Explain Panel */}
        <AnimatePresence>
          {showExplain && (
            <ExplainPanel
              data={explainData}
              loading={loadingExplain}
              onClose={() => setShowExplain(false)}
            />
          )}
        </AnimatePresence>

        {isLoading && !detail ? (
          <div className="space-y-4">
            <SkeletonBlock height={80} />
            <SkeletonBlock height={120} />
            <SkeletonBlock height={240} />
          </div>
        ) : fetchError ? (
          <EmptyState
            icon={FileText}
            title="Decision not found or not visible"
            body="You may lack clearance to view this decision, or the decision does not exist."
          />
        ) : d ? (
          <div className="space-y-6">
            {/* Header: ID, Status, Visibility, Metadata */}
            <div className="bg-surface border border-border rounded-[8px] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border/60">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-xl font-semibold text-ink num">{d.decision_id}</span>
                  <StatusBadge status={d.status} />
                  <ClearanceBadge clearance={d.visibility} />
                </div>

                <div className="flex items-center gap-2 text-xs text-ink-muted">
                  <span>Recorded:</span>
                  <Timestamp value={d.timestamp} />
                </div>
              </div>

              {/* Decision Text / Redacted Content */}
              <div className="text-sm font-medium text-ink leading-relaxed">
                {isRestricted ? (
                  <div className="flex items-start gap-2.5 text-ink-muted bg-canvas p-3.5 rounded-[6px] border border-border hatch-subtle">
                    <Lock className="w-4 h-4 text-ink-muted shrink-0 mt-0.5" />
                    <span>
                      {detail.note ||
                        'This decision is confidential. Operational content and decider identity are redacted for Internal clearance.'}
                    </span>
                  </div>
                ) : (
                  <p className="text-base text-ink font-medium">{d.decision_text}</p>
                )}
              </div>

              {/* Metadata Row: Program · Type · Root work item · Decider */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 border-t border-border/60 text-xs">
                <div>
                  <span className="text-[11px] text-ink-muted block">Program</span>
                  <span className="font-mono font-semibold text-ink">{d.program_id}</span>
                </div>

                <div>
                  <span className="text-[11px] text-ink-muted block">Decision Type</span>
                  <span className="font-medium text-ink">{d.decision_type}</span>
                </div>

                <div>
                  <span className="text-[11px] text-ink-muted block">Root Work Item</span>
                  {d.root_work_id === 'REDACTED' ? (
                    <Redacted width={60} height="1.1rem" className="align-middle" />
                  ) : (
                    <span className="font-mono font-medium text-ink">{d.root_work_id}</span>
                  )}
                </div>

                <div>
                  <span className="text-[11px] text-ink-muted block">Decider</span>
                  {d.decider_id === 'REDACTED' ? (
                    <Redacted width={50} height="1.1rem" className="align-middle" />
                  ) : (
                    <span className="font-mono font-medium text-ink">{d.decider_id}</span>
                  )}
                </div>
              </div>

              {/* Lifecycle Stepper */}
              <div className="pt-2 border-t border-border/60">
                <LifecycleStepper
                  status={d.status}
                  reverses={detail.reverses || d.reverses_id}
                  reversedBy={detail.reversed_by}
                />
              </div>
            </div>

            {/* DRAFT CALLOUT BANNER (status Draft) */}
            {isDraft && (
              <div
                role="status"
                className="rounded-[8px] border border-border bg-[#F1F5F9]/80 p-4 flex items-start gap-3 text-xs text-slate-800"
              >
                <PauseCircle className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-semibold text-xs tracking-tight uppercase text-slate-700">
                    Draft Status: No Actions Dispatched
                  </div>
                  <p className="text-slate-600 leading-relaxed">
                    {detail.note ||
                      'Draft: no impact analysis or notifications were created. Approve this decision to trigger impact discovery and notify responsible owners.'}
                  </p>
                </div>
              </div>
            )}

            {/* WHAT-IF PREVIEW PANEL (Dashed border, distinct styling) */}
            <AnimatePresence>
              {showPreview && previewData && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.18 }}
                  className="rounded-[8px] border-2 border-dashed border-accent/40 bg-accent-subtle/30 p-5 space-y-4"
                >
                  <div className="flex items-center justify-between pb-3 border-b border-accent/20">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-accent text-white uppercase tracking-wider">
                        PREVIEW · NOT SAVED
                      </span>
                      <span className="text-xs text-ink-muted">What-if simulation of downstream scope</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowPreview(false)}
                      className="text-ink-muted hover:text-ink p-1 rounded"
                      aria-label="Dismiss preview"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <ResultsView detail={previewData} isPreview={true} />
                </motion.div>
              )}
            </AnimatePresence>

            {/* REAL RESULTS VIEW (Approved / Reversed) */}
            {(isApproved || isReversed) && (
              <ResultsView detail={detail} isPreview={false} />
            )}
          </div>
        ) : null}
      </div>

      {/* APPROVE CONFIRMATION DIALOG */}
      <Dialog
        open={approveDialogOpen}
        onOpenChange={setApproveDialogOpen}
        title={`Approve Decision ${d?.decision_id}?`}
        description="Approving will run deterministic impact discovery, commit affected work items, and send targeted action notifications to all open item owners."
        confirmText="Approve & Dispatch"
        loading={approving}
        onConfirm={handleApprove}
      >
        <div className="space-y-2 py-2 text-xs text-ink-muted">
          <div>
            • Program: <span className="font-mono text-ink font-semibold">{d?.program_id}</span>
          </div>
          <div>
            • Visibility: <span className="text-ink font-semibold">{d?.visibility}</span>
          </div>
          {previewData && (
            <div className="text-accent font-medium mt-2">
              Preview estimate: {previewData.impact?.length || 0} work items affected,{' '}
              {previewData.recipients?.length || 0} stakeholders will be notified.
            </div>
          )}
        </div>
      </Dialog>

      {/* REVERSE CONFIRMATION DIALOG */}
      <Dialog
        open={reverseDialogOpen}
        onOpenChange={setReverseDialogOpen}
        title={`Reverse Decision ${d?.decision_id}?`}
        description="Reversing will withdraw pending actions, flag completed actions for review, and send correction notifications to the exact same recipient scope (R5)."
        confirmText="Confirm Reversal"
        destructive={true}
        loading={reversing}
        onConfirm={handleReverse}
      >
        <div className="space-y-3 py-2 text-xs">
          <div className="bg-[#FFF1F2] border border-[#FECDD3] text-[#9F1239] p-3 rounded-[6px] space-y-1">
            <div className="font-semibold">Consequences of reversal:</div>
            <ul className="list-disc list-inside space-y-0.5 text-[11px]">
              <li>Pending actions are automatically Withdrawn.</li>
              <li>Acted-on actions transition to ReviewRequired.</li>
              <li>Correction notifications are dispatched to all recipients.</li>
              <li>Audit log records full reconciliation history.</li>
            </ul>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reversal-reason" className="block font-semibold text-ink">
              Reason / Correction Note (optional)
            </label>
            <textarea
              id="reversal-reason"
              value={reverseReason}
              onChange={(e) => setReverseReason(e.target.value)}
              placeholder="e.g. Cancel previous budget adjustment due to timeline alignment."
              rows={3}
              className="w-full px-3 py-2 text-xs bg-canvas border border-border rounded-[6px] text-ink placeholder:text-ink-faint focus:ring-1 focus:ring-accent"
            />
          </div>
        </div>
      </Dialog>
    </div>
  )
}
