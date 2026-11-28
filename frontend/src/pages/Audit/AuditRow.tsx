import { useState } from 'react'
import { Link } from 'react-router'
import { motion, AnimatePresence } from 'motion/react'
import { ChevronRight, Lock, CornerUpLeft } from 'lucide-react'
import { Timestamp } from '@/components/common/Timestamp'
import { getEventConfig } from './eventConfig'
import { cn } from '@/lib/cn'
import type { AuditEvent } from '@/types'

interface AuditRowProps {
  event: AuditEvent
  isChainView?: boolean
  decisionTagColor?: string
  onFilterDecision?: (decisionId: string) => void
  isNew?: boolean
}

// Derive a clean, human-readable one-line summary from event.detail
function deriveSummary(event: AuditEvent): string | null {
  const { event: type, detail } = event
  if (!detail || detail.redacted === true) return null

  if (type === 'decision_received') {
    if (detail.status) return `Status: ${detail.status}`
    if (detail.reverses) return `Reverses decision ${detail.reverses}`
  }
  if (type === 'impact_computed') {
    const affected = detail.affected as string[] | undefined
    if (affected && Array.isArray(affected)) {
      return `${affected.length} items in affected scope (${affected.slice(0, 3).join(', ')}${affected.length > 3 ? '…' : ''})`
    }
  }
  if (type === 'notification_created') {
    if (detail.recipient) return `Recipient: ${detail.recipient}`
  }
  if (type === 'action_reconciled') {
    if (detail.recipient && detail.from && detail.to) {
      return `${detail.recipient} action changed: ${detail.from} → ${detail.to}`
    }
  }
  if (type === 'status_changed') {
    if (detail.from && detail.to) {
      return `Transitioned: ${detail.from} → ${detail.to}`
    }
  }
  if (type === 'acknowledged') {
    if (detail.notification) return `Notification: ${detail.notification}`
  }
  return null
}

export const AuditRow: React.FC<AuditRowProps> = ({
  event,
  isChainView,
  decisionTagColor,
  onFilterDecision,
  isNew,
}) => {
  const [expanded, setExpanded] = useState(false)
  const config = getEventConfig(event.event)
  const summary = deriveSummary(event)
  const Icon = config.icon

  const isRedacted = event.detail && event.detail.redacted === true
  const reversesRef = event.detail?.reverses as string | undefined

  return (
    <div
      style={{ contentVisibility: 'auto' }}
      className={cn(
        'relative pl-8 py-3 group transition-colors duration-120',
        expanded ? 'bg-canvas/50' : 'hover:bg-canvas/30',
        isNew && 'animate-[pulse_1.2s_ease-out]'
      )}
    >
      {/* Chain view left tag if active */}
      {isChainView && decisionTagColor && (
        <span
          aria-hidden="true"
          className={cn('absolute left-0 top-0 bottom-0 w-1', decisionTagColor)}
        />
      )}

      {/* Timeline Node Circle on the vertical rail */}
      <div
        className={cn(
          'absolute left-[-12px] top-3.5 w-6 h-6 rounded-full border flex items-center justify-center shrink-0 z-10 transition-transform duration-120 group-hover:scale-105',
          config.nodeBg,
          config.nodeBorder,
          config.nodeIconColor
        )}
      >
        <Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
      </div>

      {/* Main Row Header / Summary */}
      <div
        tabIndex={0}
        role="button"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            setExpanded(!expanded)
          }
        }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent rounded-[4px] pr-3"
      >
        <div className="flex items-center gap-2 min-w-0">
          {/* Chevron */}
          <span
            className={cn(
              'text-ink-muted transition-transform duration-180 p-0.5',
              expanded && 'rotate-90'
            )}
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </span>

          {/* Event sequence number */}
          <span className="font-mono text-[11px] font-semibold text-ink-muted w-7 shrink-0 num">
            #{event.seq}
          </span>

          {/* Event Label */}
          <span className="text-xs font-semibold text-ink tracking-tight">{config.label}</span>

          {/* Decision ID Chip */}
          {event.decision_id && (
            <Link
              to={`/decisions/${event.decision_id}`}
              onClick={(e) => e.stopPropagation()}
              className="font-mono text-[11px] font-semibold px-1.5 py-0.2 rounded bg-surface border border-border text-ink hover:text-accent hover:border-accent transition-colors num shrink-0"
            >
              {event.decision_id}
            </Link>
          )}

          {/* Reversal relationship inline connector chip: "B010 ⟶ B008" */}
          {reversesRef && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onFilterDecision?.(reversesRef)
              }}
              className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-mono bg-[#FFF1F2] border border-[#FECDD3] text-[#BE123C] hover:bg-[#FFE4E6] transition-colors shrink-0"
              title={`View chain: ${event.decision_id} reverses ${reversesRef}`}
            >
              <CornerUpLeft className="w-2.5 h-2.5" />
              <span>{event.decision_id} ⟶ {reversesRef}</span>
            </button>
          )}

          {/* Actor */}
          <span className="text-xs text-ink-muted hidden md:inline">
            by{' '}
            <span className="font-mono text-ink font-medium">
              {event.actor === 'system' ? 'System' : event.actor || 'System'}
            </span>
          </span>

          {/* Summary text */}
          {summary && (
            <span className="text-xs text-ink-muted truncate hidden lg:inline max-w-xs">
              · {summary}
            </span>
          )}
        </div>

        {/* Timestamp */}
        <div className="flex items-center gap-2 text-xs text-ink-muted shrink-0 pl-6 sm:pl-0">
          <Timestamp value={event.ts} />
        </div>
      </div>

      {/* Expandable Details Area */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
            className="overflow-hidden"
          >
            <div className="mt-2.5 ml-6 mr-3 p-3 rounded-[6px] bg-surface border border-border text-xs space-y-2">
              {isRedacted ? (
                /* REDACTED event: Hatched row with lock */
                <div className="flex items-center gap-2 p-2 rounded bg-canvas border border-border/80 hatch-subtle text-ink-muted">
                  <Lock className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                  <span className="font-medium text-[11px]">Details hidden (confidential)</span>
                </div>
              ) : (
                /* Aligned key/value list (Geist Mono values, no raw JSON braces) */
                <div className="space-y-1.5">
                  <div className="text-[10px] font-semibold text-ink-muted uppercase tracking-wider">
                    Event Parameters
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 pt-1">
                    <div>
                      <span className="text-ink-muted text-[11px] block">Actor ID</span>
                      <span className="font-mono text-ink font-medium">
                        {event.actor || 'system'}
                      </span>
                    </div>

                    <div>
                      <span className="text-ink-muted text-[11px] block">Recorded Timestamp</span>
                      <span className="font-mono text-ink font-medium">
                        {event.ts}
                      </span>
                    </div>

                    {Object.entries(event.detail || {}).map(([key, val]) => {
                      if (key === 'redacted') return null

                      return (
                        <div key={key} className={Array.isArray(val) ? 'sm:col-span-2' : ''}>
                          <span className="text-ink-muted text-[11px] capitalize block">
                            {key.replace(/_/g, ' ')}
                          </span>

                          {Array.isArray(val) ? (
                            /* Long arrays wrap as chips */
                            <div className="flex flex-wrap items-center gap-1 mt-1">
                              {val.map((item, idx) => (
                                <span
                                  key={idx}
                                  className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-canvas border border-border text-ink"
                                >
                                  {String(item)}
                                </span>
                              ))}
                            </div>
                          ) : typeof val === 'object' && val !== null ? (
                            <div className="font-mono text-[11px] text-ink bg-canvas p-1.5 rounded border border-border">
                              {JSON.stringify(val)}
                            </div>
                          ) : (
                            <span className="font-mono text-ink font-medium">
                              {String(val)}
                            </span>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
