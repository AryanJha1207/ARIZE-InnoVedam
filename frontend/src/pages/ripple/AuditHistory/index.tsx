/**
 * RIPPLE Audit History & Activity Tracking
 * -----------------------------------------
 * Chronological organizational audit timeline with compound filtering,
 * decision lifecycle tracing, and CSV compliance reporting.
 */

import React, { useState, useMemo } from 'react'
import {
  type AuditEventRecord,
  type AuditCategory,
  type AuditSeverity,
} from './data'
import { useRippleStore } from '@/context/rippleStore'
import { AuditHeader, type DateRangeOption } from './components/AuditHeader'
import { AuditMetrics } from './components/AuditMetrics'
import { AuditFilters, type SortOrder } from './components/AuditFilters'
import { AuditTimeline } from './components/AuditTimeline'
import { AuditDetailDrawer } from './components/AuditDetailDrawer'
import { AuditAccountabilityCard } from './components/AuditAccountabilityCard'
import { useRippleToast } from '@/context/toast'

const AuditHistory: React.FC = () => {
  const { success } = useRippleToast()
  const { auditEvents } = useRippleStore()

  // ── Filter & Sort State ──
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<AuditCategory | 'all'>('all')
  const [actorFilter, setActorFilter] = useState('all')
  const [severityFilter, setSeverityFilter] = useState<AuditSeverity | 'all'>('all')
  const [decisionFilter, setDecisionFilter] = useState('all')
  const [dateRange, setDateRange] = useState<DateRangeOption>('all')
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest')

  // ── Selected Event for Drawer ──
  const [selectedEvent, setSelectedEvent] = useState<AuditEventRecord | null>(null)

  // ── Derived Dropdown Options ──
  const availableActors = useMemo(() => {
    return Array.from(new Set(auditEvents.map((e) => e.actor))).sort()
  }, [auditEvents])

  const availableDecisions = useMemo(() => {
    const map = new Map<string, string>()
    auditEvents.forEach((e) => {
      if (e.relatedEntity.type === 'decision') {
        map.set(e.relatedEntity.id, e.relatedEntity.name)
      }
    })
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }))
  }, [auditEvents])

  // ── Filtered & Sorted Events ──
  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase()

    const filtered = auditEvents.filter((event) => {
      const matchSearch =
        !q ||
        event.title.toLowerCase().includes(q) ||
        event.actor.toLowerCase().includes(q) ||
        event.id.toLowerCase().includes(q) ||
        event.shortDescription.toLowerCase().includes(q) ||
        event.relatedEntity.id.toLowerCase().includes(q)

      const matchCategory = categoryFilter === 'all' || event.category === categoryFilter
      const matchActor = actorFilter === 'all' || event.actor === actorFilter
      const matchSeverity = severityFilter === 'all' || event.severity === severityFilter
      const matchDecision =
        decisionFilter === 'all' ||
        (event.relatedEntity.type === 'decision' && event.relatedEntity.id === decisionFilter)

      let matchDate = true
      if (dateRange !== 'all') {
        const ts = new Date(event.timestamp).getTime()
        if (dateRange === 'last_7d') {
          matchDate = ts >= new Date('2026-01-16T00:00:00Z').getTime()
        } else if (dateRange === 'last_14d') {
          matchDate = ts >= new Date('2026-01-09T00:00:00Z').getTime()
        } else if (dateRange === 'jan_2026_late') {
          matchDate = ts >= new Date('2026-01-15T00:00:00Z').getTime()
        } else if (dateRange === 'jan_2026_early') {
          matchDate = ts < new Date('2026-01-15T00:00:00Z').getTime()
        }
      }

      return matchSearch && matchCategory && matchActor && matchSeverity && matchDecision && matchDate
    })

    return [...filtered].sort((a, b) => {
      const diff = new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      return sortOrder === 'newest' ? diff : -diff
    })
  }, [auditEvents, search, categoryFilter, actorFilter, severityFilter, decisionFilter, dateRange, sortOrder])

  const hasFilters =
    search.trim() !== '' ||
    categoryFilter !== 'all' ||
    actorFilter !== 'all' ||
    severityFilter !== 'all' ||
    decisionFilter !== 'all' ||
    dateRange !== 'all'

  const clearAllFilters = () => {
    setSearch('')
    setCategoryFilter('all')
    setActorFilter('all')
    setSeverityFilter('all')
    setDecisionFilter('all')
    setDateRange('all')
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
      {/* Demonstration Banner */}
      <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs px-4 py-2.5 rounded-lg flex items-center justify-between">
        <div>
          <span className="font-semibold">Demonstration Audit Stream</span> — Synthetic chronological activity records aligned with RIPPLE Decisions, Tasks, Employees, and Access Control.
        </div>
        <span className="font-mono text-[11px] text-amber-700 font-medium">Frontend Simulation</span>
      </div>

      {/* Page Header */}
      <AuditHeader
        dateRange={dateRange}
        onDateRangeChange={setDateRange}
        filteredEvents={filteredEvents}
        onExportToast={() =>
          success(
            'Audit Report Exported',
            `Exported ${filteredEvents.length} filtered audit ${filteredEvents.length === 1 ? 'record' : 'records'} to CSV.`
          )
        }
      />

      {/* Overview Metrics */}
      <AuditMetrics events={filteredEvents} />

      {/* Search & Compound Filters */}
      <AuditFilters
        search={search}
        onSearch={setSearch}
        categoryFilter={categoryFilter}
        onCategoryFilter={setCategoryFilter}
        actorFilter={actorFilter}
        onActorFilter={setActorFilter}
        severityFilter={severityFilter}
        onSeverityFilter={setSeverityFilter}
        decisionFilter={decisionFilter}
        onDecisionFilter={setDecisionFilter}
        sortOrder={sortOrder}
        onSortOrder={setSortOrder}
        availableActors={availableActors}
        availableDecisions={availableDecisions}
        hasFilters={hasFilters}
        onClear={clearAllFilters}
      />

      {/* Active Result Count */}
      <div className="flex items-center justify-between text-xs text-ws-500">
        <span>
          Displaying <strong className="text-ws-800">{filteredEvents.length}</strong> of{' '}
          <strong className="text-ws-800">{auditEvents.length}</strong> recorded events
        </span>
        <span className="text-[11px] text-ws-400">
          Click any timeline entry to inspect full details and state transitions
        </span>
      </div>

      {/* Chronological Event Timeline */}
      <AuditTimeline
        events={filteredEvents}
        selectedEventId={selectedEvent?.id}
        onSelectEvent={setSelectedEvent}
        onClearFilters={clearAllFilters}
      />

      {/* Integrity & Accountability Card */}
      <AuditAccountabilityCard />

      {/* Detail Drawer */}
      <AuditDetailDrawer
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
      />
    </div>
  )
}

export default AuditHistory
