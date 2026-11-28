import React, { useMemo, useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router'
import { motion } from 'motion/react'
import {
  Search,
  Plus,
  Lock,
  CornerUpLeft,
  FilterX,
} from 'lucide-react'
import { Button } from '@/components/common/Button'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Tooltip } from '@/components/common/Tooltip'
import { Segmented } from '@/components/common/Segmented'
import { EmptyState } from '@/components/common/EmptyState'
import { ErrorBanner } from '@/components/common/ErrorBanner'
import { Kbd } from '@/components/common/Card'
import { useDecisions } from '@/state/hooks'
import { formatTimestamp, formatRelativeTimestamp, formatDateGroup, toIsoString } from '@/lib/time'
import { cn } from '@/lib/cn'
import type { DecisionSummary } from '@/types'

interface DecisionListProps {
  selectedId?: string
  onSelect: (id: string) => void
  highlightedId?: string | null
}

export const DecisionList: React.FC<DecisionListProps> = ({
  selectedId,
  onSelect,
  highlightedId,
}) => {
  const [searchParams, setSearchParams] = useSearchParams()
  const searchInputRef = useRef<HTMLInputElement>(null)
  const listContainerRef = useRef<HTMLDivElement>(null)

  // URL query params
  const statusParam = searchParams.get('status') || 'All'
  const programParam = searchParams.get('program') || 'All'
  const searchParam = searchParams.get('q') || ''

  // Fetch decisions using SWR
  const { data: decisions, error, isLoading, mutate } = useDecisions(
    statusParam !== 'All' ? { status: statusParam } : undefined
  )

  // Set filter helpers
  const setStatusFilter = (st: string) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      if (st === 'All') next.delete('status')
      else next.set('status', st)
      return next
    })
  }

  const setProgramFilter = (prog: string) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      if (prog === 'All') next.delete('program')
      else next.set('program', prog)
      return next
    })
  }

  const setSearchFilter = (q: string) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      if (!q.trim()) next.delete('q')
      else next.set('q', q)
      return next
    })
  }

  // Derive available program IDs from data dynamically
  const availablePrograms = useMemo(() => {
    if (!decisions) return []
    const progs = Array.from(new Set(decisions.map((d) => d.program_id).filter(Boolean))).sort()
    return progs
  }, [decisions])

  // Filter and search decisions (preserving server returned order)
  const filteredDecisions = useMemo(() => {
    if (!decisions) return []
    return decisions.filter((d) => {
      // Program filter
      if (programParam !== 'All' && d.program_id !== programParam) return false

      // Text search filter (id or text)
      if (searchParam.trim()) {
        const query = searchParam.toLowerCase()
        const matchId = d.decision_id.toLowerCase().includes(query)
        const matchText = d.text.toLowerCase().includes(query)
        const matchType = d.decision_type.toLowerCase().includes(query)
        if (!matchId && !matchText && !matchType) return false
      }

      return true
    })
  }, [decisions, programParam, searchParam])

  // Group decisions by day (using timestamp order)
  const groupedDecisions = useMemo(() => {
    const groups: { dateLabel: string; items: DecisionSummary[] }[] = []
    let currentDateLabel = ''
    let currentItems: DecisionSummary[] = []

    for (const d of filteredDecisions) {
      const label = formatDateGroup(d.timestamp)
      if (label !== currentDateLabel) {
        if (currentItems.length > 0) {
          groups.push({ dateLabel: currentDateLabel, items: currentItems })
        }
        currentDateLabel = label
        currentItems = [d]
      } else {
        currentItems.push(d)
      }
    }

    if (currentItems.length > 0) {
      groups.push({ dateLabel: currentDateLabel, items: currentItems })
    }

    return groups
  }, [filteredDecisions])

  // Flat list for keyboard index calculations
  const flatItems = filteredDecisions

  // Keyboard navigation: ↑/↓ moves selection, "/" focuses search, "n" opens new decision composer
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept if user is typing in an input, textarea, or select
      const activeEl = document.activeElement
      const isInput =
        activeEl instanceof HTMLInputElement ||
        activeEl instanceof HTMLTextAreaElement ||
        activeEl instanceof HTMLSelectElement

      if (e.key === '/' && !isInput) {
        e.preventDefault()
        searchInputRef.current?.focus()
        return
      }

      if (e.key === 'n' && !isInput && !e.metaKey && !e.ctrlKey) {
        e.preventDefault()
        setSearchParams((prev) => {
          const next = new URLSearchParams(prev)
          next.set('new', '1')
          return next
        })
        return
      }

      if (flatItems.length === 0) return

      if (e.key === 'ArrowDown') {
        e.preventDefault()
        const currentIndex = flatItems.findIndex((d) => d.decision_id === selectedId)
        const nextIndex = currentIndex < flatItems.length - 1 ? currentIndex + 1 : 0
        const nextId = flatItems[nextIndex]?.decision_id
        if (nextId) onSelect(nextId)
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        const currentIndex = flatItems.findIndex((d) => d.decision_id === selectedId)
        const prevIndex = currentIndex > 0 ? currentIndex - 1 : flatItems.length - 1
        const prevId = flatItems[prevIndex]?.decision_id
        if (prevId) onSelect(prevId)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [flatItems, selectedId, onSelect, setSearchParams])

  const clearAllFilters = () => {
    setSearchParams(new URLSearchParams())
  }

  return (
    <div className="flex flex-col h-full bg-surface border-r border-border min-w-0 select-none">
      {/* Sticky List Header */}
      <div className="p-3.5 border-b border-border space-y-3 bg-surface sticky top-0 z-20">
        {/* Title row + New button */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold tracking-tight text-ink">Decisions</h2>
            <span className="px-1.5 py-0.2 rounded-full text-[11px] font-mono bg-canvas border border-border text-ink-muted num">
              {filteredDecisions.length}
            </span>
          </div>

          <Button
            size="sm"
            variant="primary"
            leadingIcon={<Plus className="w-3.5 h-3.5" />}
            onClick={() => {
              setSearchParams((prev) => {
                const next = new URLSearchParams(prev)
                next.set('new', '1')
                return next
              })
            }}
          >
            New decision
          </Button>
        </div>

        {/* Filter Row 1: Segmented status */}
        <Segmented
          size="sm"
          value={statusParam}
          onChange={setStatusFilter}
          options={[
            { value: 'All', label: 'All' },
            { value: 'Draft', label: 'Draft' },
            { value: 'Approved', label: 'Approved' },
            { value: 'Reversed', label: 'Reversed' },
          ]}
          name="decision-status-filter"
          className="w-full justify-between"
        />

        {/* Filter Row 2: Search input + Program Select */}
        <div className="flex items-center gap-2">
          {/* Search box */}
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-ink-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchParam}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder="Search id or text (/)..."
              className="w-full h-7 pl-8 pr-2 text-xs bg-canvas border border-border rounded-[6px] text-ink placeholder:text-ink-faint focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </div>

          {/* Program Select */}
          <select
            value={programParam}
            onChange={(e) => setProgramFilter(e.target.value)}
            aria-label="Filter by Program"
            className="h-7 px-2 text-xs bg-canvas border border-border rounded-[6px] text-ink font-mono focus:outline-none focus:ring-1 focus:ring-accent cursor-pointer"
          >
            <option value="All">All Programs</option>
            {availablePrograms.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Decision Rows Container */}
      <div ref={listContainerRef} className="flex-1 overflow-y-auto divide-y divide-border/40 relative">
        {isLoading && !decisions ? (
          <div className="p-3 space-y-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="py-2.5 px-3 space-y-1.5 border-b border-border/40">
                <div className="flex items-center justify-between">
                  <div className="w-20 h-4 bg-border/60 rounded animate-pulse" />
                  <div className="w-14 h-4 bg-border/60 rounded animate-pulse" />
                </div>
                <div className="w-3/4 h-3.5 bg-border/40 rounded animate-pulse" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="p-4">
            <ErrorBanner error={error} onRetry={() => mutate()} />
          </div>
        ) : filteredDecisions.length === 0 ? (
          <div className="p-6 text-center">
            <EmptyState
              icon={FilterX}
              title="No decisions found"
              body="No decisions match the current filter criteria."
              action={
                <Button size="sm" variant="secondary" onClick={clearAllFilters}>
                  Clear filters
                </Button>
              }
            />
          </div>
        ) : (
          groupedDecisions.map((group) => (
            <div key={group.dateLabel} className="relative">
              {/* Sticky Date Group Header */}
              <div className="sticky top-0 z-10 px-3 py-1 bg-canvas border-y border-border/60 text-[10px] font-semibold tracking-wider text-ink-muted uppercase">
                {group.dateLabel}
              </div>

              {/* Group items */}
              <div>
                {group.items.map((d) => {
                  const isSelected = d.decision_id === selectedId
                  const isRestricted = d.text === 'Confidential decision'
                  const isHighlighted = d.decision_id === highlightedId

                  return (
                    <div
                      key={d.decision_id}
                      onClick={() => onSelect(d.decision_id)}
                      tabIndex={0}
                      role="button"
                      aria-selected={isSelected}
                      style={{ contentVisibility: 'auto' }}
                      className={cn(
                        'relative px-3.5 py-2.5 transition-colors duration-120 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent group',
                        isSelected ? 'bg-canvas text-ink' : 'hover:bg-canvas/60 text-ink',
                        isRestricted && 'hatch-subtle bg-slate-50/50',
                        isHighlighted && 'animate-[pulse_1.2s_ease-out]'
                      )}
                    >
                      {/* Active Row Sliding 2px Accent Indicator */}
                      {isSelected && (
                        <motion.div
                          layoutId="active-row-indicator"
                          className="absolute left-0 top-0 bottom-0 w-[2.5px] bg-accent"
                          transition={{ type: 'spring', stiffness: 420, damping: 38 }}
                        />
                      )}

                      {/* Line 1: ID (mono), StatusBadge, Lock if confidential, Relative Time & Program */}
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-mono text-xs font-semibold text-ink num shrink-0">
                            {d.decision_id}
                          </span>
                          <StatusBadge status={d.status} className="scale-90 origin-left" />
                          {d.visibility === 'Confidential' && (
                            <Tooltip content="Confidential Decision (clearance protected)">
                              <Lock className="w-3 h-3 text-ink-muted shrink-0" strokeWidth={1.5} />
                            </Tooltip>
                          )}
                        </div>

                        <div className="flex items-center gap-2 text-[11px] text-ink-muted shrink-0">
                          <Tooltip content={`Full timestamp: ${formatTimestamp(d.timestamp)} (${toIsoString(d.timestamp)})`}>
                            <span className="num font-mono cursor-help">
                              {formatRelativeTimestamp(d.timestamp)}
                            </span>
                          </Tooltip>
                          <span className="font-mono text-[10px] bg-canvas px-1 py-0.2 rounded border border-border/80">
                            {d.program_id}
                          </span>
                        </div>
                      </div>

                      {/* Line 2: Text single-line truncated with tooltip */}
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <Tooltip content={d.text}>
                          <p className="text-xs text-ink-muted group-hover:text-ink truncate font-normal flex-1">
                            {isRestricted ? (
                              <span className="inline-flex items-center gap-1.5 text-ink-muted italic">
                                <Lock className="w-2.5 h-2.5" />
                                <span>Confidential decision</span>
                              </span>
                            ) : (
                              d.text
                            )}
                          </p>
                        </Tooltip>

                        {/* Reversal indicator link chip */}
                        {d.reverses_id && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              onSelect(d.reverses_id!)
                            }}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] text-[10px] font-mono bg-canvas border border-border text-ink-muted hover:text-accent hover:border-accent transition-colors shrink-0"
                            title={`Reverses decision ${d.reverses_id}`}
                          >
                            <CornerUpLeft className="w-2.5 h-2.5" />
                            <span>{d.reverses_id}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Footer with keyboard hints */}
      <div className="px-3 py-1.5 border-t border-border bg-canvas/40 text-[10px] text-ink-muted flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <span>Navigate</span>
          <div className="flex items-center gap-1">
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span>Search</span>
          <Kbd>/</Kbd>
        </div>
        <div className="flex items-center gap-2">
          <span>New</span>
          <Kbd>N</Kbd>
        </div>
      </div>
    </div>
  )
}
