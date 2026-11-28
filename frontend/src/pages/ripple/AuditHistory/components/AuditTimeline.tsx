import React from 'react'
import {
  FileCog,
  Network,
  Bell,
  CheckSquare,
  Users,
  ShieldCheck,
  Lock,
  Cpu,
  Clock,
  ArrowRight,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react'
import { Avatar } from '@/components/ui'
import type { AuditEventRecord, AuditCategory } from '../data'
import { CATEGORY_STYLES, SEVERITY_CONFIG, OUTCOME_CONFIG, formatTimestamp } from '../utils'

interface Props {
  events: AuditEventRecord[]
  selectedEventId?: string
  onSelectEvent: (event: AuditEventRecord) => void
  onClearFilters: () => void
}

const CATEGORY_ICONS: Record<AuditCategory, React.FC<{ className?: string }>> = {
  Decisions: FileCog,
  'Impact Analysis': Network,
  Notifications: Bell,
  Tasks: CheckSquare,
  'Employees & Teams': Users,
  'Access Control': ShieldCheck,
  Confidentiality: Lock,
  'System Activity': Cpu,
}

export const AuditTimeline: React.FC<Props> = ({
  events,
  selectedEventId,
  onSelectEvent,
  onClearFilters,
}) => {
  if (events.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-ws-100 py-16 px-6 text-center shadow-xs">
        <p className="text-sm font-semibold text-ws-800">No audit events match your filters</p>
        <p className="text-xs text-ws-500 mt-1">
          Try broadening your date range, category, or search criteria.
        </p>
        <button
          onClick={onClearFilters}
          className="mt-4 px-3 py-1.5 rounded-lg bg-brand-50 text-brand-700 text-xs font-semibold hover:bg-brand-100 transition-colors"
        >
          Reset all filters
        </button>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-xl border border-ws-100 p-5 shadow-xs">
      <div className="relative space-y-4">
        {/* Vertical timeline rail */}
        <div className="hidden sm:block absolute left-5 top-4 bottom-4 w-px bg-ws-200" />

        {events.map((event) => {
          const catStyle = CATEGORY_STYLES[event.category]
          const sevStyle = SEVERITY_CONFIG[event.severity]
          const outStyle = OUTCOME_CONFIG[event.outcome]
          const isSelected = event.id === selectedEventId

          let IconComponent = CATEGORY_ICONS[event.category]
          if (event.eventType === 'decision_reversed') IconComponent = RotateCcw
          if (event.eventType === 'access_denied') IconComponent = ShieldAlert

          return (
            <div
              key={event.id}
              onClick={() => onSelectEvent(event)}
              className={`relative sm:pl-12 group cursor-pointer`}
            >
              {/* Timeline Pin Icon */}
              <div
                className={`hidden sm:flex absolute left-1.5 top-4 w-7 h-7 rounded-full items-center justify-center border shadow-2xs transition-colors z-10 ${
                  event.severity === 'critical'
                    ? 'bg-red-50 border-red-200 text-red-600'
                    : isSelected
                    ? 'bg-brand-600 border-brand-600 text-white'
                    : 'bg-white border-ws-200 text-ws-500 group-hover:border-brand-300 group-hover:text-brand-600'
                }`}
              >
                <IconComponent className="w-3.5 h-3.5" />
              </div>

              {/* Event Card */}
              <div
                className={`rounded-xl border border-l-4 ${catStyle.borderClass} p-4 transition-all ${
                  isSelected
                    ? 'bg-brand-50/30 border-brand-300 shadow-sm'
                    : 'bg-white border-ws-100 hover:border-ws-300 hover:shadow-xs'
                }`}
              >
                {/* Top Meta Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold text-ws-400">
                      {event.id}
                    </span>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${catStyle.badgeClass}`}>
                      {catStyle.label}
                    </span>
                    <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${sevStyle.badgeClass}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${sevStyle.dotClass}`} />
                      {sevStyle.label}
                    </span>
                    {event.outcome !== 'success' && (
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${outStyle.badgeClass}`}>
                        {outStyle.label}
                      </span>
                    )}
                  </div>

                  <span className="flex items-center gap-1 text-[11px] text-ws-400 font-medium">
                    <Clock className="w-3 h-3" />
                    {formatTimestamp(event.timestamp)}
                  </span>
                </div>

                {/* Title & Description */}
                <h3 className="text-sm font-semibold text-ws-900 group-hover:text-brand-700 transition-colors">
                  {event.title}
                </h3>
                <p className="text-xs text-ws-600 mt-1 leading-relaxed">
                  {event.shortDescription}
                </p>

                {/* Bottom Footer Row: Actor & Related Entity */}
                <div className="mt-3 pt-2.5 border-t border-ws-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <Avatar name={event.actor} size="xs" />
                    <span className="font-semibold text-ws-800">{event.actor}</span>
                    <span className="text-ws-400">· {event.actorRole}</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-[11px] bg-ws-50 border border-ws-200 px-2 py-0.5 rounded text-ws-700 font-medium">
                      <span className="font-mono text-ws-400 mr-1">{event.relatedEntity.id}</span>
                      {event.relatedEntity.name}
                    </span>
                    <span className="text-[11px] font-semibold text-brand-600 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5">
                      Inspect <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
