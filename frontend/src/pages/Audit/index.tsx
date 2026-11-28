import { useState, useMemo } from 'react'
import { useSearchParams, Link } from 'react-router'
import {
  ScrollText,
  FilterX,
  Check,
  Layers,
  ArrowDownUp,
} from 'lucide-react'
import { Page } from '@/components/common/Page'
import { Button } from '@/components/common/Button'
import { EmptyState } from '@/components/common/EmptyState'
import { ErrorBanner } from '@/components/common/ErrorBanner'
import { SkeletonBlock } from '@/components/common/Loading'
import { useAudit, useDecisions } from '@/state/hooks'
import { useCurrentUser } from '@/state/user'
import { formatDateGroup } from '@/lib/time'
import { AuditRow } from './AuditRow'
import { ALL_EVENT_TYPES, getEventConfig } from './eventConfig'
import { cn } from '@/lib/cn'
import type { AuditEvent } from '@/types'

export default function AuditPage() {
  const { user } = useCurrentUser()
  const [searchParams, setSearchParams] = useSearchParams()

  // Pagination limit state
  const [limit, setLimit] = useState(200)

  // URL Query Parameters
  const decisionFilter = searchParams.get('decision') || 'All'
  const eventTypesParam = searchParams.get('types')
  const selectedEventTypes = useMemo(() => {
    if (!eventTypesParam) return []
    return eventTypesParam.split(',').filter(Boolean)
  }, [eventTypesParam])

  // Chain view toggle state
  const isChainViewParam = searchParams.get('chain') === '1'

  // Fetch audit log
  const {
    data: auditEvents,
    error: auditError,
    isLoading: loadingAudit,
    mutate: revalidateAudit,
  } = useAudit({
    decision_id: decisionFilter !== 'All' ? decisionFilter : undefined,
    chain: isChainViewParam,
    limit,
  })

  // Fetch all decisions for the dropdown filter and chain mapping
  const { data: decisions } = useDecisions()

  // Find related reversal decisions for chain view
  const activeDecision = useMemo(() => {
    if (decisionFilter === 'All' || !decisions) return null
    return decisions.find((d) => d.decision_id === decisionFilter)
  }, [decisionFilter, decisions])

  // Decisions list for chain view
  const chainDecisionIds = useMemo(() => {
    if (!activeDecision) return []
    const ids = [activeDecision.decision_id]
    if (activeDecision.reverses_id) ids.push(activeDecision.reverses_id)
    // Also find decisions that reverse this decision
    const childReversals = (decisions || [])
      .filter((d) => d.reverses_id === activeDecision.decision_id)
      .map((d) => d.decision_id)
    ids.push(...childReversals)
    return Array.from(new Set(ids))
  }, [activeDecision, decisions])

  // Filter setters
  const setDecisionFilter = (dId: string) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      if (dId === 'All') {
        next.delete('decision')
        next.delete('chain')
      } else {
        next.set('decision', dId)
      }
      return next
    })
  }

  const toggleEventType = (type: string) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      let nextTypes = [...selectedEventTypes]
      if (nextTypes.includes(type)) {
        nextTypes = nextTypes.filter((t) => t !== type)
      } else {
        nextTypes.push(type)
      }
      if (nextTypes.length === 0) next.delete('types')
      else next.set('types', nextTypes.join(','))
      return next
    })
  }

  const toggleChainView = () => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      if (isChainViewParam) next.delete('chain')
      else next.set('chain', '1')
      return next
    })
  }

  const clearFilters = () => {
    setSearchParams(new URLSearchParams())
  }

  // Filter events based on selected event types (and chain view if enabled)
  const filteredEvents = useMemo(() => {
    if (!auditEvents) return []

    return auditEvents.filter((event) => {
      // Event type filter
      if (selectedEventTypes.length > 0 && !selectedEventTypes.includes(event.event)) {
        return false
      }

      // Chain view filter: include all events belonging to the chain
      if (isChainViewParam && chainDecisionIds.length > 0) {
        if (!event.decision_id || !chainDecisionIds.includes(event.decision_id)) {
          return false
        }
      }

      return true
    })
  }, [auditEvents, selectedEventTypes, isChainViewParam, chainDecisionIds])

  // Group events by day for sticky headers
  const groupedEvents = useMemo(() => {
    const groups: { dateLabel: string; events: AuditEvent[] }[] = []
    let currentDateLabel = ''
    let currentList: AuditEvent[] = []

    for (const event of filteredEvents) {
      const label = formatDateGroup(event.ts)
      if (label !== currentDateLabel) {
        if (currentList.length > 0) {
          groups.push({ dateLabel: currentDateLabel, events: currentList })
        }
        currentDateLabel = label
        currentList = [event]
      } else {
        currentList.push(event)
      }
    }

    if (currentList.length > 0) {
      groups.push({ dateLabel: currentDateLabel, events: currentList })
    }

    return groups
  }, [filteredEvents])

  return (
    <Page
      title="Audit Trail"
      subtitle="Append-only verification log of decision states, lifecycle triggers, and action dispatches."
      actions={
        <div className="flex items-center gap-2">
          <span className="text-xs text-ink-muted">
            Showing <strong className="font-mono text-ink num">{filteredEvents.length}</strong> events as{' '}
            <strong className="font-mono text-ink">{user?.employee_id}</strong>
          </span>
        </div>
      }
    >
      <div className="space-y-6">
        {/* FILTERS & CONTROLS CONTAINER */}
        <div className="bg-surface border border-border rounded-[8px] p-4.5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Decision Filter Dropdown */}
            <div className="flex items-center gap-2.5 flex-wrap">
              <label htmlFor="decision-filter" className="text-xs font-semibold text-ink">
                Decision:
              </label>
              <select
                id="decision-filter"
                value={decisionFilter}
                onChange={(e) => setDecisionFilter(e.target.value)}
                className="h-8 px-2.5 text-xs bg-canvas border border-border rounded-[6px] text-ink font-mono focus:ring-1 focus:ring-accent cursor-pointer"
              >
                <option value="All">All decisions</option>
                {decisions?.map((d) => (
                  <option key={d.decision_id} value={d.decision_id}>
                    {d.decision_id} ({d.decision_type} · {d.program_id})
                  </option>
                ))}
              </select>

              {/* Chain View Toggle (only enabled when a specific decision is selected) */}
              {decisionFilter !== 'All' && chainDecisionIds.length > 1 && (
                <button
                  type="button"
                  onClick={toggleChainView}
                  className={cn(
                    'h-8 px-2.5 text-xs font-medium rounded-[6px] border transition-colors flex items-center gap-1.5 cursor-pointer',
                    isChainViewParam
                      ? 'bg-accent text-white border-accent'
                      : 'bg-canvas text-ink-muted border-border hover:text-ink'
                  )}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Chain view ({chainDecisionIds.join(' ↔ ')})</span>
                </button>
              )}
            </div>

            {/* Clear filters action */}
            {(decisionFilter !== 'All' || selectedEventTypes.length > 0 || isChainViewParam) && (
              <Button
                size="sm"
                variant="ghost"
                onClick={clearFilters}
                leadingIcon={<FilterX className="w-3.5 h-3.5" />}
              >
                Reset filters
              </Button>
            )}
          </div>

          {/* Event-type Multi-Select Filter Chips */}
          <div className="space-y-1.5 pt-2 border-t border-border/60">
            <div className="text-[11px] font-semibold text-ink-muted uppercase tracking-wider">
              Filter by Event Type ({selectedEventTypes.length > 0 ? selectedEventTypes.length : 'All'})
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {ALL_EVENT_TYPES.map((type) => {
                const isSelected = selectedEventTypes.includes(type)
                const config = getEventConfig(type)

                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => toggleEventType(type)}
                    className={cn(
                      'px-2 py-1 rounded-[4px] text-xs font-medium border transition-colors duration-120 flex items-center gap-1.5 cursor-pointer select-none',
                      isSelected
                        ? 'bg-ink text-white border-ink'
                        : 'bg-canvas text-ink-muted border-border hover:bg-canvas/80 hover:text-ink'
                    )}
                  >
                    <span>{config.label}</span>
                    {isSelected && <Check className="w-3 h-3 text-white" />}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        {/* TIMELINE CONTAINER */}
        <div className="bg-surface border border-border rounded-[8px] p-6">
          {loadingAudit && !auditEvents ? (
            <div className="space-y-6 pl-8 relative">
              <div className="absolute left-[11px] top-0 bottom-0 w-[1px] bg-border" />
              {Array.from({ length: 8 }).map((_, idx) => (
                <div key={idx} className="space-y-2 py-2">
                  <SkeletonBlock height={20} className="w-1/4" />
                  <SkeletonBlock height={32} className="w-3/4" />
                </div>
              ))}
            </div>
          ) : auditError ? (
            <ErrorBanner error={auditError} onRetry={() => revalidateAudit()} />
          ) : filteredEvents.length === 0 ? (
            <EmptyState
              icon={ScrollText}
              title="No events yet"
              body="No audit events matched the selected filters. Process a decision or run a replay in Admin."
              action={
                <Link to="/admin">
                  <Button size="sm" variant="secondary">
                    Go to Admin & Replay
                  </Button>
                </Link>
              }
            />
          ) : (
            <div className="relative">
              {/* Continuous vertical rail line */}
              <div
                aria-hidden="true"
                className="absolute left-[11px] top-3 bottom-3 w-[1px] bg-border z-0"
              />

              {/* Grouped Day Sections */}
              <div className="space-y-6">
                {groupedEvents.map((group) => (
                  <div key={group.dateLabel} className="space-y-1">
                    {/* Sticky Day Header */}
                    <div className="sticky top-0 z-20 py-1 bg-surface">
                      <span className="inline-block px-2.5 py-0.5 rounded-[4px] bg-canvas border border-border text-[10px] font-mono font-semibold uppercase tracking-wider text-ink-muted">
                        {group.dateLabel}
                      </span>
                    </div>

                    {/* Day Events */}
                    <div className="divide-y divide-border/30">
                      {group.events.map((ev, index) => {
                        // Tag color for chain view
                        let tagColor: string | undefined
                        if (isChainViewParam && activeDecision) {
                          tagColor =
                            ev.decision_id === activeDecision.decision_id
                              ? 'bg-accent'
                              : 'bg-[#EA580C]'
                        }

                        return (
                          <AuditRow
                            key={ev.seq}
                            event={ev}
                            isChainView={isChainViewParam}
                            decisionTagColor={tagColor}
                            onFilterDecision={setDecisionFilter}
                            isNew={index === 0 && ev.seq === (auditEvents?.[0]?.seq ?? 0)}
                          />
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Load Earlier / More Pagination Button */}
          {auditEvents && auditEvents.length >= limit && (
            <div className="pt-6 border-t border-border mt-6 flex justify-center">
              <Button
                size="md"
                variant="secondary"
                onClick={() => setLimit((prev) => prev + 200)}
                leadingIcon={<ArrowDownUp className="w-3.5 h-3.5" />}
              >
                Load earlier events (Limit: {limit + 200})
              </Button>
            </div>
          )}
        </div>
      </div>
    </Page>
  )
}
