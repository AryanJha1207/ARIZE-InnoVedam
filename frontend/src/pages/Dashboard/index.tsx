import { useState } from 'react'
import { Link } from 'react-router'
import { motion } from 'motion/react'
import {
  Lock,
  PauseCircle,
  ArrowRight,
  Database,
  ChevronRight,
} from 'lucide-react'
import { Page } from '@/components/common/Page'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Tooltip } from '@/components/common/Tooltip'
import { Button } from '@/components/common/Button'
import { Timestamp } from '@/components/common/Timestamp'
import { SkeletonBlock } from '@/components/common/Loading'
import { EmptyState } from '@/components/common/EmptyState'
import { AnimatedNumber } from '@/components/common/AnimatedNumber'
import { useDashboard, useDecisions } from '@/state/hooks'
import { useCurrentUser } from '@/state/user'
import { cn } from '@/lib/cn'
import type { ActionStatus, DecisionStatus } from '@/types'

// Action status order and colors matching design tokens
const ACTION_STATUS_ORDER: ActionStatus[] = [
  'Pending',
  'Acknowledged',
  'InProgress',
  'Completed',
  'Blocked',
  'Withdrawn',
  'ReviewRequired',
]

const ACTION_COLORS: Record<ActionStatus, { bg: string; dot: string; label: string }> = {
  Pending: { bg: 'bg-[#D97706]', dot: 'bg-[#D97706]', label: 'Pending' },
  Acknowledged: { bg: 'bg-[#2563EB]', dot: 'bg-[#2563EB]', label: 'Acknowledged' },
  InProgress: { bg: 'bg-[#1F4FD8]', dot: 'bg-[#1F4FD8]', label: 'In Progress' },
  Completed: { bg: 'bg-[#1A7F4B]', dot: 'bg-[#1A7F4B]', label: 'Completed' },
  Blocked: { bg: 'bg-[#DC2626]', dot: 'bg-[#DC2626]', label: 'Blocked' },
  Withdrawn: { bg: 'bg-[#9CA3AF]', dot: 'bg-[#9CA3AF]', label: 'Withdrawn' },
  ReviewRequired: { bg: 'bg-[#EA580C]', dot: 'bg-[#EA580C]', label: 'Review Required' },
}

const DECISION_STATUS_ORDER: DecisionStatus[] = ['Approved', 'Draft', 'Reversed']

const DECISION_COLORS: Record<DecisionStatus, { bar: string; label: string }> = {
  Approved: { bar: 'bg-[#1A7F4B]', label: 'Approved' },
  Draft: { bar: 'bg-[#64748B]', label: 'Draft' },
  Reversed: { bar: 'bg-[#BE123C]', label: 'Reversed' },
  Revised: { bar: 'bg-[#4F46E5]', label: 'Revised' },
}

export default function DashboardPage() {
  const { user } = useCurrentUser()
  const { data: counts, isLoading: loadingCounts } = useDashboard()
  const { data: decisions, isLoading: loadingDecisions } = useDecisions()

  const [hoveredActionStatus, setHoveredActionStatus] = useState<ActionStatus | null>(null)

  // Compute decisions numbers
  const decisionsByStatus = counts?.decisions_by_status || {}
  const totalDecisions = Object.values(decisionsByStatus).reduce((a, b) => a + b, 0)
  const approvedDecisions = decisionsByStatus.Approved || 0
  const draftDecisions = decisionsByStatus.Draft || 0
  const reversedDecisions = decisionsByStatus.Reversed || 0

  // Compute actions numbers
  const actionsByStatus = counts?.actions_by_status || {}
  const totalActions = Object.values(actionsByStatus).reduce((a, b) => a + b, 0)
  const pendingActions = actionsByStatus.Pending || 0
  const inProgressActions = actionsByStatus.InProgress || 0
  const completedActions = actionsByStatus.Completed || 0
  const reviewOpen = counts?.review_open || 0
  const redactedCount = counts?.redacted_notifications || 0
  const draftsHeld = counts?.drafts_held || 0

  // Recent 8 decisions by timestamp desc
  const recentDecisions = decisions ? decisions.slice(0, 8) : []

  // Max count for decisions horizontal bars scaling
  const maxDecisionCount = Math.max(approvedDecisions, draftDecisions, reversedDecisions, 1)

  return (
    <Page
      title="Operations Overview"
      subtitle="Cross-team operational impact, active governance queues, and decision ripples."
      actions={
        <div className="flex items-center gap-2">
          {/* View-as Awareness Caption */}
          <span className="text-xs text-ink-muted">
            Showing what <span className="font-mono text-ink font-semibold">{user?.employee_id}</span> can see
          </span>
        </div>
      }
    >
      <div className="space-y-6">
        {/* ROW 1: KPI STRIP (Single container, hairline-divided vertical sections) */}
        {loadingCounts && !counts ? (
          <SkeletonBlock height={88} className="rounded-[8px]" />
        ) : (
          <div className="bg-surface border border-border rounded-[8px] grid grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-border overflow-hidden">
            {/* Tile 1: Decisions */}
            <div className="p-4 space-y-1">
              <div className="text-xs font-medium text-ink-muted">Decisions</div>
              <div className="text-2xl font-semibold tracking-tight text-ink num">
                <AnimatedNumber value={totalDecisions} />
              </div>
              <div className="text-xs text-ink-faint">
                {approvedDecisions} approved · {draftDecisions} draft
              </div>
            </div>

            {/* Tile 2: Pending Actions */}
            <div className="p-4 space-y-1">
              <div className="text-xs font-medium text-ink-muted">Pending Actions</div>
              <div className="text-2xl font-semibold tracking-tight text-ink num">
                <AnimatedNumber value={pendingActions} />
              </div>
              <div className="text-xs text-ink-faint">Awaiting recipient action</div>
            </div>

            {/* Tile 3: In Progress / Completed */}
            <div className="p-4 space-y-1">
              <div className="text-xs font-medium text-ink-muted">In Progress / Completed</div>
              <div className="text-2xl font-semibold tracking-tight text-ink num flex items-baseline gap-1.5">
                <span><AnimatedNumber value={inProgressActions} /></span>
                <span className="text-base text-ink-muted font-normal">/</span>
                <span className="text-base text-[#15653A] font-medium"><AnimatedNumber value={completedActions} /></span>
              </div>
              <div className="text-xs text-ink-faint">Active execution progress</div>
            </div>

            {/* Tile 4: Review Open */}
            <div
              className={cn(
                'p-4 space-y-1 transition-colors',
                reviewOpen > 0 && 'bg-[#FFF7ED]/50 cursor-pointer hover:bg-[#FFF7ED]'
              )}
            >
              <div className="text-xs font-medium text-ink-muted flex items-center justify-between">
                <span>Review Open</span>
                {reviewOpen > 0 && (
                  <span className="w-2 h-2 rounded-full bg-[#EA580C] shrink-0" />
                )}
              </div>
              <div
                className={cn(
                  'text-2xl font-semibold tracking-tight num',
                  reviewOpen > 0 ? 'text-[#9A3412]' : 'text-ink'
                )}
              >
                {reviewOpen > 0 ? (
                  <Link to="/actions?status=ReviewRequired" className="hover:underline">
                    <AnimatedNumber value={reviewOpen} />
                  </Link>
                ) : (
                  <AnimatedNumber value={reviewOpen} />
                )}
              </div>
              <div className="text-xs text-ink-faint">
                {reviewOpen > 0 ? 'Reversal reconciliation needed' : 'All reviews resolved'}
              </div>
            </div>

            {/* Tile 5: Redacted Notifications */}
            <div className="p-4 space-y-1 col-span-2 lg:col-span-1">
              <div className="text-xs font-medium text-ink-muted flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                <span>Redacted Notices</span>
              </div>
              <div className="text-2xl font-semibold tracking-tight text-ink num">
                <AnimatedNumber value={redactedCount} />
              </div>
              <div className="text-xs text-ink-faint">Confidential scope protected</div>
            </div>
          </div>
        )}

        {/* ROW 2: 8 + 4 GRID (Actions by Status Stacked Bar & Decisions by Status) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Actions by Status (8 columns) */}
          <div className="lg:col-span-8 bg-surface border border-border rounded-[8px] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-ink">
                  Actions by Status
                </h3>
                <p className="text-xs text-ink-muted mt-0.5">
                  Distribution of {totalActions} generated action notices
                </p>
              </div>

              <Link
                to="/actions"
                className="text-xs text-accent hover:underline flex items-center gap-1 font-medium"
              >
                <span>View action queue</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            {/* Horizontal Stacked Bar */}
            {loadingCounts && !counts ? (
              <div className="w-full h-4 bg-canvas rounded animate-pulse" />
            ) : (
              <div className="w-full h-4 bg-canvas rounded-full overflow-hidden flex select-none border border-border/40">
                {ACTION_STATUS_ORDER.map((status, idx) => {
                  const count = actionsByStatus[status] || 0
                  if (count === 0 && totalActions > 0) return null
                  const percent = totalActions > 0 ? (count / totalActions) * 100 : 0
                  const isDimmed = hoveredActionStatus !== null && hoveredActionStatus !== status
                  const config = ACTION_COLORS[status]

                  return (
                    <Tooltip
                      key={status}
                      content={`${config.label}: ${count} (${Math.round(percent)}%)`}
                    >
                      <motion.div
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{
                          duration: 0.4,
                          delay: idx * 0.03,
                          ease: [0.2, 0, 0, 1],
                        }}
                        style={{ width: `${percent}%`, originX: 0 }}
                        onMouseEnter={() => setHoveredActionStatus(status)}
                        onMouseLeave={() => setHoveredActionStatus(null)}
                        className={cn(
                          'h-full transition-opacity duration-150 cursor-pointer',
                          config.bg,
                          isDimmed && 'opacity-25'
                        )}
                      />
                    </Tooltip>
                  )
                })}
              </div>
            )}

            {/* Legend Table: Dot + Label + Count + Percentage */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-border/50 text-xs">
              {ACTION_STATUS_ORDER.map((status) => {
                const count = actionsByStatus[status] || 0
                const percent = totalActions > 0 ? Math.round((count / totalActions) * 100) : 0
                const isHovered = hoveredActionStatus === status
                const config = ACTION_COLORS[status]

                return (
                  <Link
                    key={status}
                    to={`/actions?status=${status}`}
                    onMouseEnter={() => setHoveredActionStatus(status)}
                    onMouseLeave={() => setHoveredActionStatus(null)}
                    className={cn(
                      'flex items-center justify-between p-1.5 rounded-[4px] transition-colors',
                      count === 0 ? 'text-ink-faint opacity-60' : 'text-ink hover:bg-canvas',
                      isHovered && 'bg-canvas font-medium'
                    )}
                  >
                    <div className="flex items-center gap-1.5 truncate">
                      <span className={cn('w-2 h-2 rounded-full shrink-0', config.dot)} />
                      <span className="truncate">{config.label}</span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 pl-1 font-mono num">
                      <span>{count}</span>
                      <span className="text-[10px] text-ink-muted">({percent}%)</span>
                    </div>
                  </Link>
                )
              })}
            </div>
          </div>

          {/* Right: Decisions by Status (4 columns) */}
          <div className="lg:col-span-4 bg-surface border border-border rounded-[8px] p-5 space-y-4">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink">
                Decisions by Status
              </h3>
              <p className="text-xs text-ink-muted mt-0.5">Total {totalDecisions} tracked decisions</p>
            </div>

            {loadingCounts && !counts ? (
              <div className="space-y-3 py-2">
                <div className="w-full h-6 bg-canvas rounded animate-pulse" />
                <div className="w-full h-6 bg-canvas rounded animate-pulse" />
                <div className="w-full h-6 bg-canvas rounded animate-pulse" />
              </div>
            ) : (
              <div className="space-y-3 pt-1">
                {DECISION_STATUS_ORDER.map((status) => {
                  const count = decisionsByStatus[status] || 0
                  const widthPercent = (count / maxDecisionCount) * 100
                  const config = DECISION_COLORS[status]

                  return (
                    <Link
                      key={status}
                      to={`/decisions?status=${status}`}
                      className="block group space-y-1"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-ink font-medium group-hover:text-accent transition-colors">
                          {config.label}
                        </span>
                        <span className="font-mono text-xs text-ink font-semibold num">{count}</span>
                      </div>

                      {/* Scaled bar */}
                      <div className="w-full h-2 bg-canvas rounded-full overflow-hidden border border-border/40">
                        <motion.div
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          transition={{ duration: 0.5, ease: [0.2, 0, 0, 1] }}
                          style={{ width: `${widthPercent}%`, originX: 0 }}
                          className={cn('h-full rounded-full', config.bar)}
                        />
                      </div>
                    </Link>
                  )
                })}
              </div>
            )}

            {/* R1 Reinforcement Callout */}
            <div className="p-3 bg-canvas border border-border rounded-[6px] text-xs text-ink-muted flex items-start gap-2">
              <PauseCircle className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
              <span>
                <strong>R1 Governance:</strong> {draftsHeld} drafts held. No downstream actions are
                created until approval.
              </span>
            </div>
          </div>
        </div>

        {/* ROW 3: RECENT DECISIONS (Last 8 by timestamp desc) */}
        <div className="bg-surface border border-border rounded-[8px] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-border flex items-center justify-between bg-canvas/40">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink">
                Recent Decisions
              </h3>
              <p className="text-xs text-ink-muted mt-0.5">Most recent managerial decision records</p>
            </div>

            <Link
              to="/decisions"
              className="text-xs text-accent hover:underline flex items-center gap-1 font-medium"
            >
              <span>View all decisions</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-border/50 text-xs">
            {loadingDecisions && !decisions ? (
              <div className="p-4 space-y-2">
                <div className="w-full h-8 bg-canvas rounded animate-pulse" />
                <div className="w-full h-8 bg-canvas rounded animate-pulse" />
                <div className="w-full h-8 bg-canvas rounded animate-pulse" />
              </div>
            ) : recentDecisions.length === 0 ? (
              <div className="p-8 text-center">
                <EmptyState
                  icon={Database}
                  title="No decisions yet"
                  body="No decisions recorded in database. Import the workbook in Admin to populate baseline data."
                  action={
                    <Link to="/admin">
                      <Button size="sm" variant="primary">
                        Go to Admin & Import
                      </Button>
                    </Link>
                  }
                />
              </div>
            ) : (
              recentDecisions.map((d) => {
                const isRestricted = d.text === 'Confidential decision'

                return (
                  <Link
                    key={d.decision_id}
                    to={`/decisions/${d.decision_id}`}
                    className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 hover:bg-canvas transition-all duration-120 active:scale-[0.995] gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono text-xs font-semibold text-ink num shrink-0">
                        {d.decision_id}
                      </span>
                      <StatusBadge status={d.status} className="scale-90 origin-left" />

                      {d.visibility === 'Confidential' && (
                        <Tooltip content="Confidential Decision">
                          <Lock className="w-3 h-3 text-ink-muted shrink-0" strokeWidth={1.5} />
                        </Tooltip>
                      )}

                      <span className="text-xs text-ink truncate font-medium max-w-md">
                        {isRestricted ? (
                          <span className="inline-flex items-center gap-1 text-ink-muted italic">
                            <Lock className="w-2.5 h-2.5" />
                            <span>Confidential decision</span>
                          </span>
                        ) : (
                          d.text
                        )}
                      </span>
                    </div>

                    <div className="flex items-center gap-4 shrink-0 pl-6 sm:pl-0 text-xs text-ink-muted">
                      <span className="font-mono text-[11px] bg-canvas px-1.5 py-0.2 rounded border border-border">
                        {d.program_id}
                      </span>
                      <Timestamp value={d.timestamp} />
                    </div>
                  </Link>
                )
              })
            )}
          </div>
        </div>
      </div>
    </Page>
  )
}
