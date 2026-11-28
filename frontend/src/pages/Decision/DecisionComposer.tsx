import React, { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  X,
  Sparkles,
  ChevronDown,
  CheckCircle2,
  RefreshCw,
  ArrowRight,
  Shield,
  Bot,
} from 'lucide-react'
import { Button } from '@/components/common/Button'
import { Segmented } from '@/components/common/Segmented'
import { ErrorBanner } from '@/components/common/ErrorBanner'
import { Tooltip } from '@/components/common/Tooltip'
import { Dialog } from '@/components/common/Dialog'
import { useToast } from '@/components/common/Toast'
import { api, ApiError } from '@/api/client'
import { useDecisions } from '@/state/hooks'
import { cn } from '@/lib/cn'
import type {
  Visibility,
  InterpretResult,
  DecisionType,
  CreateDecisionRequest,
} from '@/types'

const DELIVERABLES = [
  'Scope',
  'Build',
  'QA',
  'Launch assets',
  'Sales enablement',
  'Support training',
  'Budget',
  'Contract',
  'Delivery',
  'Security review',
]

const PROGRAMS = [
  'P001', 'P002', 'P003', 'P004', 'P005', 'P006',
  'P007', 'P008', 'P009', 'P010', 'P011', 'P012',
]

const TEMPLATE_EXAMPLES = [
  {
    label: 'Reschedule (Demo Step 1)',
    text: 'Suspend: Security review for program 08; move milestone by 5 working days.',
    visibility: 'Confidential' as Visibility,
  },
  {
    label: 'Budget revision',
    text: 'Budget revision: Build for program 01; apply revised operational instruction.',
    visibility: 'Internal' as Visibility,
  },
  {
    label: 'Reverse decision',
    text: 'Reverse: Cancel previous budget revision for program 08; reverses decision B008.',
    visibility: 'Confidential' as Visibility,
  },
  {
    label: 'Ambiguous / Unclear ("push it by a week")',
    text: 'push it by a week',
    visibility: 'Internal' as Visibility,
  },
]

interface DecisionComposerProps {
  open: boolean
  onClose: () => void
  onSuccess: (newDecisionId: string) => void
}

export const DecisionComposer: React.FC<DecisionComposerProps> = ({
  open,
  onClose,
  onSuccess,
}) => {
  const { toast } = useToast()
  const { data: existingDecisions } = useDecisions({ status: 'Approved' })

  // Form input state
  const [text, setText] = useState('')
  const [visibility, setVisibility] = useState<Visibility>('Internal')

  // Interpretation state
  const [interpreting, setInterpreting] = useState(false)
  const [interpretResult, setInterpretResult] = useState<InterpretResult | null>(null)
  const [interpretedText, setInterpretedText] = useState<string>('')
  const [interpretError, setInterpretError] = useState<ApiError | Error | null>(null)

  // Clarification / override form values
  const [clarifyProgram, setClarifyProgram] = useState<string>('')
  const [clarifyDeliverable, setClarifyDeliverable] = useState<string>('')
  const [clarifyType, setClarifyType] = useState<DecisionType | ''>('')
  const [clarifyReversesId, setClarifyReversesId] = useState<string>('')

  // Submission state
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<ApiError | Error | null>(null)

  // Example menu dropdown
  const [exampleMenuOpen, setExampleMenuOpen] = useState(false)

  // Discard confirmation dialog
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false)

  // Element refs for focus management
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const interpretationHeadingRef = useRef<HTMLHeadingElement>(null)
  const firstClarifyFieldRef = useRef<HTMLSelectElement>(null)

  // Reset or initialize when sheet opens
  useEffect(() => {
    if (open) {
      setTimeout(() => textareaRef.current?.focus(), 100)
    } else {
      // Clean up when closing
      setText('')
      setVisibility('Internal')
      setInterpretResult(null)
      setInterpretedText('')
      setInterpretError(null)
      setSaveError(null)
      setClarifyProgram('')
      setClarifyDeliverable('')
      setClarifyType('')
      setClarifyReversesId('')
      setExampleMenuOpen(false)
    }
  }, [open])

  // Is interpretation stale?
  const isStale = interpretResult !== null && text !== interpretedText

  // Handle Interpretation API call
  const handleInterpret = async () => {
    if (text.trim().length < 8) return
    setInterpreting(true)
    setInterpretError(null)
    setSaveError(null)

    try {
      const res = await api.interpret({ text, visibility })
      setInterpretResult(res)
      setInterpretedText(text)

      // Pre-fill clarification fields if interpretation already found something
      if (res.interpretation) {
        if (res.interpretation.program_id) setClarifyProgram(res.interpretation.program_id)
        if (res.interpretation.deliverable) setClarifyDeliverable(res.interpretation.deliverable)
        if (res.interpretation.decision_type) setClarifyType(res.interpretation.decision_type)
        if (res.interpretation.reverses_id) setClarifyReversesId(res.interpretation.reverses_id)
      }

      // Move focus based on outcome
      setTimeout(() => {
        if (res.status === 'needs_clarification') {
          firstClarifyFieldRef.current?.focus()
        } else {
          interpretationHeadingRef.current?.focus()
        }
      }, 50)
    } catch (err: unknown) {
      setInterpretError(err instanceof ApiError ? err : new Error(String(err)))
    } finally {
      setInterpreting(false)
    }
  }

  // Handle Save as Draft
  const handleSaveDraft = async () => {
    setSaving(true)
    setSaveError(null)

    const payload: CreateDecisionRequest = {
      text,
      visibility,
      program_id: clarifyProgram || interpretResult?.interpretation?.program_id || null,
      decision_type: (clarifyType || interpretResult?.interpretation?.decision_type || null) as DecisionType | null,
      reverses_id: clarifyReversesId || interpretResult?.interpretation?.reverses_id || null,
    }

    try {
      const res = await api.createDecision(payload)
      const createdId = res.decision.decision_id || 'D001'
      toast({
        type: 'success',
        title: `Draft ${createdId} saved · 0 actions`,
        message: 'Stored as Draft. No impact analysis or notifications were created.',
      })
      onSuccess(createdId)
    } catch (err: unknown) {
      if (err instanceof ApiError && (err.code === 'needs_clarification' || err.status === 422)) {
        // Server asks for clarification
        const details = err.details as { questions?: string[]; missing?: string[] } | undefined
        if (details && details.questions) {
          setInterpretResult({
            status: 'needs_clarification',
            interpretation: {
              ...(interpretResult?.interpretation || {
                decision_type: 'Other',
                program_id: null,
                root_work_id: null,
                deliverable: null,
                reverses_id: null,
                instruction: null,
                visibility,
                missing: details.missing || ['program_id', 'deliverable'],
                confidence: 0.3,
                source: 'llm',
              }),
              missing: details.missing || ['program_id', 'deliverable'],
            },
            questions: details.questions,
          })
          setTimeout(() => firstClarifyFieldRef.current?.focus(), 50)
          return
        }
      }
      setSaveError(err instanceof ApiError ? err : new Error(String(err)))
    } finally {
      setSaving(false)
    }
  }

  // Keyboard shortcut: ⌘/Ctrl+Enter in textarea calls interpret
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault()
      if (text.trim().length >= 8 && !interpreting) {
        handleInterpret()
      }
    }
  }

  // Close handler with discard check
  const requestClose = () => {
    if (text.trim().length > 0) {
      setDiscardDialogOpen(true)
    } else {
      onClose()
    }
  }

  // Check if clarification missing fields are satisfied
  const isClarificationComplete = () => {
    if (!interpretResult || interpretResult.status !== 'needs_clarification') return true
    const missing = interpretResult.interpretation.missing || []
    if (missing.includes('program_id') && !clarifyProgram) return false
    if (missing.includes('deliverable') && !clarifyDeliverable) return false
    if (missing.includes('reverses_id') && !clarifyReversesId) return false
    return true
  }

  const confidenceScore = interpretResult?.interpretation?.confidence ?? 0
  const confidencePercent = Math.round(confidenceScore * 100)

  return (
    <>
      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-50 flex justify-end">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={requestClose}
              className="fixed inset-0 bg-black/40"
              aria-hidden="true"
            />

            {/* Right Slide-over Sheet (responsive: centered dialog on mobile) */}
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 420, damping: 38 }}
              className="relative z-50 w-full max-w-[640px] bg-surface h-full shadow-dialog border-l border-border flex flex-col min-h-0 text-ink"
              role="dialog"
              aria-modal="true"
              aria-labelledby="composer-title"
            >
              {/* Header */}
              <div className="h-14 px-6 border-b border-border flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2.5">
                  <h2 id="composer-title" className="text-sm font-semibold tracking-tight text-ink">
                    New Decision
                  </h2>
                  <span className="text-xs text-ink-muted">· Draft intake</span>
                </div>

                <div className="flex items-center gap-2">
                  {/* Template Examples Menu */}
                  <div className="relative">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setExampleMenuOpen(!exampleMenuOpen)}
                      trailingIcon={<ChevronDown className="w-3 h-3" />}
                    >
                      Use example
                    </Button>

                    <AnimatePresence>
                      {exampleMenuOpen && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.96, y: 2 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.96, y: 2 }}
                          transition={{ duration: 0.12 }}
                          className="absolute right-0 mt-1 w-64 bg-surface border border-border rounded-[8px] shadow-popover z-50 p-1"
                        >
                          <div className="px-2 py-1 text-[10px] font-semibold text-ink-muted uppercase">
                            Templated Scenarios
                          </div>
                          {TEMPLATE_EXAMPLES.map((ex) => (
                            <button
                              key={ex.label}
                              type="button"
                              onClick={() => {
                                setText(ex.text)
                                setVisibility(ex.visibility)
                                setExampleMenuOpen(false)
                                textareaRef.current?.focus()
                              }}
                              className="w-full text-left px-2 py-1.5 rounded-[4px] text-xs text-ink hover:bg-canvas transition-colors"
                            >
                              <div className="font-medium">{ex.label}</div>
                              <div className="text-[11px] text-ink-muted truncate">{ex.text}</div>
                            </button>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Close button */}
                  <button
                    type="button"
                    onClick={requestClose}
                    className="p-1.5 text-ink-muted hover:text-ink rounded-[6px] hover:bg-canvas transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    aria-label="Close composer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Scrollable Body */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {/* ZONE 1: INPUT */}
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="decision-text" className="block text-xs font-semibold text-ink">
                      Decision Text
                    </label>
                    <textarea
                      id="decision-text"
                      ref={textareaRef}
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder="e.g. Suspend: Security review for program 08; move milestone by 5 working days."
                      rows={4}
                      className="w-full px-3 py-2.5 text-xs bg-canvas border border-border rounded-[6px] text-ink placeholder:text-ink-faint focus:outline-none focus:ring-1 focus:ring-accent font-sans leading-relaxed resize-none"
                    />
                    <div className="flex items-center justify-between text-[11px] text-ink-muted">
                      <span>Type a templated or free-form managerial decision.</span>
                      <span className="font-mono text-ink-faint">⌘ + Enter to interpret</span>
                    </div>
                  </div>

                  {/* Visibility selector */}
                  <div className="space-y-1.5 pt-1">
                    <label className="block text-xs font-semibold text-ink">Clearance Visibility</label>
                    <Segmented
                      size="sm"
                      value={visibility}
                      onChange={(val) => setVisibility(val as Visibility)}
                      options={[
                        { value: 'Internal', label: 'Internal' },
                        { value: 'Confidential', label: 'Confidential' },
                      ]}
                      className="w-full justify-between"
                      name="composer-visibility"
                    />
                    <p className="text-[11px] text-ink-muted">
                      {visibility === 'Confidential'
                        ? 'Recipients without Confidential clearance will only see a restricted notice.'
                        : 'Visible to all affected team members across programs.'}
                    </p>
                  </div>

                  {/* Interpret Button Row */}
                  <div className="pt-2 flex items-center justify-between">
                    <div>
                      <Button
                        size="md"
                        variant="primary"
                        loading={interpreting}
                        disabled={text.trim().length < 8}
                        onClick={handleInterpret}
                        leadingIcon={<Sparkles className="w-3.5 h-3.5" />}
                      >
                        Interpret
                      </Button>
                    </div>
                    <span className="text-[11px] text-ink-muted italic">
                      Interpreting doesn't save anything.
                    </span>
                  </div>

                  {/* Interpretation error if any */}
                  {interpretError && <ErrorBanner error={interpretError} onRetry={handleInterpret} />}
                </div>

                {/* ZONE 2: INTERPRETATION CARD */}
                <AnimatePresence>
                  {interpretResult && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: isStale ? 0.6 : 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
                      className={cn(
                        'border rounded-[8px] p-4.5 space-y-4 transition-opacity duration-150',
                        interpretResult.status === 'ok'
                          ? 'bg-surface border-border'
                          : 'bg-[#FFFBEB] border-[#FDE68A]'
                      )}
                    >
                      {/* Header row: Status + Stale indicator */}
                      <div className="flex items-center justify-between pb-3 border-b border-border/60">
                        <div className="flex items-center gap-2">
                          <h3
                            ref={interpretationHeadingRef}
                            tabIndex={-1}
                            className="text-xs font-semibold uppercase tracking-wider text-ink focus:outline-none"
                            aria-live="polite"
                          >
                            {interpretResult.status === 'ok' ? 'Structured Interpretation' : 'Clarification Required'}
                          </h3>
                          {interpretResult.status === 'ok' && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-accent" />
                          )}
                        </div>

                        {/* Stale indicator badge */}
                        {isStale && (
                          <button
                            type="button"
                            onClick={handleInterpret}
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[4px] bg-canvas border border-border text-[11px] font-medium text-accent hover:bg-accent-subtle cursor-pointer"
                          >
                            <RefreshCw className="w-2.5 h-2.5" />
                            <span>Text modified · Re-interpret</span>
                          </button>
                        )}
                      </div>

                      {/* Needs Clarification Prompt */}
                      {interpretResult.status === 'needs_clarification' && (
                        <div className="space-y-3">
                          <div className="text-xs text-[#92400E] font-medium">
                            {interpretResult.questions.length > 0
                              ? `We need ${interpretResult.questions.length} more details to resolve the root work item:`
                              : 'Please provide missing structured details:'}
                          </div>

                          <ul className="text-xs text-[#78350F] list-disc list-inside space-y-1">
                            {interpretResult.questions.map((q, idx) => (
                              <li key={idx}>{q}</li>
                            ))}
                          </ul>

                          {/* Dynamic missing field inputs */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                            {interpretResult.interpretation.missing.includes('program_id') && (
                              <div className="space-y-1">
                                <label className="block text-[11px] font-semibold text-ink">
                                  Program ID *
                                </label>
                                <select
                                  ref={firstClarifyFieldRef}
                                  value={clarifyProgram}
                                  onChange={(e) => setClarifyProgram(e.target.value)}
                                  className="w-full h-7 px-2 text-xs bg-surface border border-border rounded-[6px] text-ink font-mono focus:ring-1 focus:ring-accent"
                                >
                                  <option value="">Select program...</option>
                                  {PROGRAMS.map((p) => (
                                    <option key={p} value={p}>
                                      {p}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}

                            {interpretResult.interpretation.missing.includes('deliverable') && (
                              <div className="space-y-1">
                                <label className="block text-[11px] font-semibold text-ink">
                                  Deliverable *
                                </label>
                                <select
                                  value={clarifyDeliverable}
                                  onChange={(e) => setClarifyDeliverable(e.target.value)}
                                  className="w-full h-7 px-2 text-xs bg-surface border border-border rounded-[6px] text-ink focus:ring-1 focus:ring-accent"
                                >
                                  <option value="">Select deliverable...</option>
                                  {DELIVERABLES.map((d) => (
                                    <option key={d} value={d}>
                                      {d}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}

                            {interpretResult.interpretation.missing.includes('reverses_id') && (
                              <div className="space-y-1 sm:col-span-2">
                                <label className="block text-[11px] font-semibold text-ink">
                                  Reverses Approved Decision *
                                </label>
                                <select
                                  value={clarifyReversesId}
                                  onChange={(e) => setClarifyReversesId(e.target.value)}
                                  className="w-full h-7 px-2 text-xs bg-surface border border-border rounded-[6px] text-ink font-mono focus:ring-1 focus:ring-accent"
                                >
                                  <option value="">Select target decision to reverse...</option>
                                  {existingDecisions?.map((ed) => (
                                    <option key={ed.decision_id} value={ed.decision_id}>
                                      {ed.decision_id} ({ed.decision_type} · {ed.program_id})
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Structured Key/Value Grid (for status: ok or filled clarification) */}
                      {interpretResult.status === 'ok' && (
                        <div className="grid grid-cols-2 gap-3 text-xs">
                          <div>
                            <span className="text-[11px] text-ink-muted block">Decision Type</span>
                            <span className="font-semibold text-ink">
                              {interpretResult.interpretation.decision_type || 'Other'}
                            </span>
                          </div>

                          <div>
                            <span className="text-[11px] text-ink-muted block">Program</span>
                            <span className="font-mono font-semibold text-ink">
                              {interpretResult.interpretation.program_id || '—'}
                            </span>
                          </div>

                          <div>
                            <span className="text-[11px] text-ink-muted block">Root Work Item</span>
                            <span className="font-mono text-ink">
                              {interpretResult.interpretation.root_work_id || '—'}{' '}
                              {interpretResult.interpretation.deliverable && (
                                <span className="text-ink-muted">({interpretResult.interpretation.deliverable})</span>
                              )}
                            </span>
                          </div>

                          <div>
                            <span className="text-[11px] text-ink-muted block">Instruction</span>
                            <span className="text-ink truncate block">
                              {interpretResult.interpretation.instruction || '—'}
                            </span>
                          </div>

                          {interpretResult.interpretation.reverses_id && (
                            <div className="col-span-2">
                              <span className="text-[11px] text-ink-muted block">Reverses</span>
                              <span className="font-mono text-accent font-semibold">
                                {interpretResult.interpretation.reverses_id}
                              </span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Confidence Meter & Source Attribution */}
                      <div className="pt-2 border-t border-border/60 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-ink-muted">Confidence</span>
                          <div className="w-20 h-1.5 bg-canvas border border-border rounded-full overflow-hidden">
                            <div
                              style={{ width: `${confidencePercent}%` }}
                              className={cn(
                                'h-full transition-all duration-300',
                                confidencePercent >= 80 ? 'bg-[#15653A]' : 'bg-[#D97706]'
                              )}
                            />
                          </div>
                          <span className="font-mono text-[11px] text-ink-muted num">
                            {confidencePercent}%
                          </span>
                        </div>

                        {/* Source chip */}
                        <Tooltip content="AI interprets. Rules decide. LLM parses managerial intentions while deterministic algorithms execute policy.">
                          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[4px] bg-canvas border border-border text-[11px] font-medium text-ink-muted cursor-help">
                            {interpretResult.interpretation.source === 'llm' ? (
                              <Bot className="w-3 h-3 text-accent" />
                            ) : (
                              <Shield className="w-3 h-3 text-[#15653A]" />
                            )}
                            <span className="capitalize">
                              {interpretResult.interpretation.source === 'template'
                                ? 'Template'
                                : interpretResult.interpretation.source === 'llm'
                                ? 'Language Model'
                                : 'Structured Input'}
                            </span>
                          </div>
                        </Tooltip>
                      </div>

                      {/* Save as Draft error banner if any */}
                      {saveError && <ErrorBanner error={saveError} onRetry={handleSaveDraft} />}

                      {/* Footer Actions */}
                      <div className="pt-3 border-t border-border/60 flex items-center justify-between">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => textareaRef.current?.focus()}
                        >
                          Edit text
                        </Button>

                        <div className="text-right">
                          <Button
                            size="md"
                            variant="primary"
                            loading={saving}
                            disabled={!isClarificationComplete() || isStale}
                            onClick={handleSaveDraft}
                            trailingIcon={<ArrowRight className="w-3.5 h-3.5" />}
                          >
                            Save as draft
                          </Button>
                          <div className="text-[10px] text-ink-muted mt-1">
                            Saved as a draft. No impact analysis will run and nothing is sent.
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Discard confirmation dialog */}
      <Dialog
        open={discardDialogOpen}
        onOpenChange={setDiscardDialogOpen}
        title="Discard Unsaved Decision?"
        description="You have typed content in the composer. Leaving now will discard your draft."
        confirmText="Discard Draft"
        destructive={true}
        onConfirm={() => {
          setDiscardDialogOpen(false)
          onClose()
        }}
      />
    </>
  )
}
