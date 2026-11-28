import React, { useState } from 'react'
import { Link } from 'react-router'
import { motion, AnimatePresence } from 'motion/react'
import {
  ChevronRight,
  ChevronDown,
  AlertTriangle,
  ArrowRight,
  Users,
  Network,
  ExternalLink,
  Layers,
} from 'lucide-react'
import { Stat } from '@/components/common/Card'
import { Button } from '@/components/common/Button'
import { Redacted } from '@/components/common/ClearanceBadge'
import { cn } from '@/lib/cn'
import type { DecisionDetail } from '@/types'

interface ResultsViewProps {
  detail: DecisionDetail
  isPreview?: boolean
}

export const ResultsView: React.FC<ResultsViewProps> = ({ detail }) => {
  const [expandedPaths, setExpandedPaths] = useState<Record<string, boolean>>({})
  const [showExcluded, setShowExcluded] = useState(false)

  const { impact = [], excluded = [], recipients = [], review_items = [], decision } = detail

  // Derive counts from impact
  const totalAffected = impact.length
  const directCount = impact.filter((i) => i.kind === 'direct' || i.kind === 'root').length
  const indirectCount = impact.filter((i) => i.kind === 'indirect').length
  const closedCount = impact.filter((i) => !i.notify_owner || i.work_status === 'Closed').length

  const togglePath = (workId: string) => {
    setExpandedPaths((prev) => ({ ...prev, [workId]: !prev[workId] }))
  }

  // Open review items
  const openReviews = review_items.filter((r) => r.state === 'Open')

  return (
    <div className="space-y-6">
      {/* 1. Open Review Items Warning Callout */}
      {openReviews.length > 0 && (
        <div className="rounded-[8px] border border-[#FDBA74] bg-[#FFF7ED] p-4 text-xs text-[#9A3412] space-y-2">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="w-4 h-4 text-[#EA580C] shrink-0" />
            <span>Governance Review Required ({openReviews.length})</span>
          </div>
          <div className="space-y-1.5 pl-6">
            {openReviews.map((rev) => (
              <div key={rev.review_id} className="leading-relaxed">
                <span className="font-mono font-medium">{rev.review_id}:</span> {rev.reason}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. Impact Summary Strip (Stat cards, 4 across, tabular numbers) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Stat
          label="Total Affected"
          value={totalAffected}
          subtext="Direct + Indirect scope"
        />
        <Stat
          label="Direct Impact"
          value={directCount}
          subtext="Root + Depth 1 items"
        />
        <Stat
          label="Indirect Impact"
          value={indirectCount}
          subtext="Depth ≥ 2 dependencies"
        />
        <Stat
          label="Closed (Traversed)"
          value={closedCount}
          subtext="Not notified per R3"
        />
      </div>

      {/* 3. Impact Table */}
      <div className="bg-surface border border-border rounded-[8px] overflow-hidden">
        <div className="px-4 py-3 border-b border-border flex items-center justify-between bg-canvas/40">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-ink-muted shrink-0" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink">
              Affected Work Items ({impact.length})
            </h3>
          </div>
          <span className="text-[11px] text-ink-muted">Click row to view dependency path</span>
        </div>

        <div className="divide-y divide-border/50 text-xs">
          {impact.length === 0 ? (
            <div className="p-6 text-center text-ink-muted">No affected items in scope.</div>
          ) : (
            impact.map((item) => {
              const isExpanded = !!expandedPaths[item.work_id]
              const isClosed = !item.notify_owner || item.work_status === 'Closed'

              return (
                <div key={item.work_id} className="transition-colors hover:bg-canvas/50">
                  <div
                    onClick={() => togglePath(item.work_id)}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 cursor-pointer select-none"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        type="button"
                        aria-label="Toggle path"
                        className="text-ink-muted p-0.5 rounded hover:bg-black/5"
                      >
                        {isExpanded ? (
                          <ChevronDown className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5" />
                        )}
                      </button>

                      <span className="font-mono font-semibold text-ink num">{item.work_id}</span>

                      {/* Kind chip */}
                      <span
                        className={cn(
                          'px-1.5 py-0.2 rounded text-[10px] font-mono uppercase tracking-wide border',
                          item.kind === 'root' && 'bg-slate-100 text-slate-700 border-slate-200',
                          item.kind === 'direct' && 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]',
                          item.kind === 'indirect' && 'bg-[#EEF2FF] text-accent border-[#C7D2FE]'
                        )}
                      >
                        {item.kind} (d{item.depth})
                      </span>

                      {/* Closed not notified chip */}
                      {isClosed && (
                        <span className="px-1.5 py-0.2 rounded text-[10px] bg-canvas text-ink-muted border border-border">
                          Closed, not notified
                        </span>
                      )}

                      <span className="text-ink-muted truncate text-[11px] max-w-xs">{item.reason}</span>
                    </div>

                    <div className="flex items-center gap-4 shrink-0 pl-6 sm:pl-0">
                      <div className="text-[11px] text-ink-muted">
                        Owner:{' '}
                        {item.owner_id === 'REDACTED' ? (
                          <Redacted width={45} height="0.9rem" className="align-middle" />
                        ) : (
                          <span className="font-mono text-ink font-medium">{item.owner_id}</span>
                        )}
                      </div>

                      <span
                        className={cn(
                          'px-1.5 py-0.2 rounded text-[10px] font-medium border',
                          item.work_status === 'Open'
                            ? 'bg-[#EAF7EE] text-[#15653A] border-[#BBF7D0]'
                            : 'bg-canvas text-ink-muted border-border'
                        )}
                      >
                        {item.work_status}
                      </span>
                    </div>
                  </div>

                  {/* Expandable path disclosure */}
                  <AnimatePresence>
                    {isExpanded && item.path && item.path.length > 0 && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.16 }}
                        className="px-10 pb-3 text-xs bg-canvas/30 text-ink-muted border-t border-border/40"
                      >
                        <div className="pt-2 flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-[11px] text-ink">Traversal Path:</span>
                          <div className="flex items-center gap-1.5 font-mono text-xs">
                            {item.path.map((step, idx) => (
                              <React.Fragment key={idx}>
                                {idx > 0 && <ArrowRight className="w-3 h-3 text-ink-muted shrink-0" />}
                                <span
                                  className={cn(
                                    'px-1.5 py-0.5 rounded border num',
                                    step === item.work_id
                                      ? 'bg-accent text-white border-accent font-semibold'
                                      : 'bg-surface border-border text-ink'
                                  )}
                                >
                                  {step}
                                </span>
                              </React.Fragment>
                            ))}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )
            })
          )}
        </div>

        {/* Excluded items collapsible section */}
        {excluded.length > 0 && (
          <div className="border-t border-border bg-canvas/20">
            <button
              type="button"
              onClick={() => setShowExcluded(!showExcluded)}
              className="w-full px-4 py-2 text-left text-xs font-medium text-ink-muted hover:text-ink flex items-center justify-between"
            >
              <span>Excluded Items ({excluded.length})</span>
              {showExcluded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </button>
            {showExcluded && (
              <div className="px-4 pb-3 divide-y divide-border/30 text-xs">
                {excluded.map((ex) => (
                  <div key={ex.work_id} className="py-1.5 flex items-center justify-between">
                    <span className="font-mono font-medium text-ink">{ex.work_id}</span>
                    <span className="text-ink-muted text-[11px]">{ex.reason}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 4. Recipients List (Stakeholder Notification Targets) */}
      <div className="bg-surface border border-border rounded-[8px] p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-ink-muted shrink-0" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink">
              Action Recipients ({recipients.length})
            </h3>
          </div>
          <span className="text-[11px] text-ink-muted">Distinct owners of open affected items (R3)</span>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {recipients.length === 0 ? (
            <div className="text-xs text-ink-muted">No recipients notified.</div>
          ) : (
            recipients.map((recId) => {
              if (recId === 'REDACTED') {
                return (
                  <div key="redacted" className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] bg-canvas border border-border">
                    <Redacted width={50} height="1rem" className="align-middle" />
                  </div>
                )
              }

              // Count items owned by this recipient in this decision
              const ownedCount = impact.filter((i) => i.owner_id === recId && i.notify_owner).length

              return (
                <div
                  key={recId}
                  className="inline-flex items-center gap-2 px-2.5 py-1 rounded-[6px] bg-canvas border border-border text-xs text-ink hover:border-[#D1D1CE] transition-colors"
                >
                  <span className="font-mono font-semibold text-accent num">{recId}</span>
                  <span className="text-[11px] text-ink-muted">
                    ({ownedCount} {ownedCount === 1 ? 'item' : 'items'})
                  </span>
                </div>
              )
            })
          )}
        </div>
      </div>

      {/* 5. Deep Navigation Links */}
      <div className="flex flex-wrap items-center gap-3 pt-2">
        <Link to={`/impact/${decision.decision_id}`}>
          <Button
            size="md"
            variant="secondary"
            leadingIcon={<Network className="w-4 h-4 text-accent" />}
            trailingIcon={<ExternalLink className="w-3.5 h-3.5 text-ink-muted" />}
          >
            Open Impact Graph
          </Button>
        </Link>

        <Link to="/actions">
          <Button
            size="md"
            variant="ghost"
            leadingIcon={<Users className="w-4 h-4 text-ink-muted" />}
            trailingIcon={<ArrowRight className="w-3.5 h-3.5" />}
          >
            Open Action Centre
          </Button>
        </Link>
      </div>
    </div>
  )
}
