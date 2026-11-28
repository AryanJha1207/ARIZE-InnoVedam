import React from 'react'
import {
  X,
  Clock,
  ExternalLink,
  CheckCircle2,
  ArrowRight,
  Globe,
  Shield,
  FileText,
} from 'lucide-react'
import { Avatar, Button } from '@/components/ui'
import { useNavigate } from 'react-router'
import type { AuditEventRecord } from '../data'
import { CATEGORY_STYLES, SEVERITY_CONFIG, OUTCOME_CONFIG, formatTimestamp } from '../utils'

interface Props {
  event: AuditEventRecord | null
  onClose: () => void
}

export const AuditDetailDrawer: React.FC<Props> = ({ event, onClose }) => {
  const navigate = useNavigate()

  if (!event) return null

  const catStyle = CATEGORY_STYLES[event.category]
  const sevStyle = SEVERITY_CONFIG[event.severity]
  const outStyle = OUTCOME_CONFIG[event.outcome]

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/30 backdrop-blur-xs z-40"
        onClick={onClose}
      />

      {/* Drawer */}
      <div className="fixed right-0 top-0 h-full w-full max-w-xl bg-white shadow-2xl z-50 flex flex-col">
        {/* Header */}
        <div className={`border-l-4 ${catStyle.borderClass} px-6 pt-6 pb-4 border-b border-ws-100 bg-ws-50/50`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="font-mono text-xs font-bold text-ws-600 bg-white px-2 py-0.5 rounded border border-ws-200">
                  {event.id}
                </span>
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${catStyle.badgeClass}`}>
                  {catStyle.label}
                </span>
                <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${sevStyle.badgeClass}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${sevStyle.dotClass}`} />
                  {sevStyle.label}
                </span>
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${outStyle.badgeClass}`}>
                  {outStyle.label}
                </span>
              </div>
              <h2 className="text-base font-bold text-ws-900 leading-snug">{event.title}</h2>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 text-ws-400 hover:text-ws-700 rounded-lg hover:bg-ws-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5 text-xs">
          {/* Actor & Timestamp */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 bg-ws-50 rounded-xl border border-ws-100 flex items-center gap-3">
              <Avatar name={event.actor} size="md" />
              <div>
                <p className="text-[10px] uppercase font-semibold text-ws-400">Actor</p>
                <p className="font-bold text-ws-900">{event.actor}</p>
                <p className="text-[11px] text-ws-500">{event.actorRole} · {event.actorId}</p>
              </div>
            </div>

            <div className="p-3 bg-ws-50 rounded-xl border border-ws-100 flex flex-col justify-center">
              <p className="text-[10px] uppercase font-semibold text-ws-400 flex items-center gap-1">
                <Clock className="w-3 h-3" /> Recorded Timestamp
              </p>
              <p className="font-bold text-ws-900 mt-0.5">{formatTimestamp(event.timestamp)}</p>
              <p className="text-[10px] font-mono text-ws-400 mt-0.5">{event.timestamp}</p>
            </div>
          </div>

          {/* Related Entity & Navigation */}
          <div>
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-ws-500 mb-2">
              Related Organizational Entity
            </h4>
            <div className="p-3.5 bg-brand-50/50 border border-brand-100 rounded-xl flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] font-bold text-brand-700">{event.relatedEntity.id}</span>
                  <span className="text-[10px] uppercase font-semibold px-1.5 py-0.2 rounded bg-white text-brand-600 border border-brand-200">
                    {event.relatedEntity.type}
                  </span>
                </div>
                <p className="font-semibold text-ws-900 mt-0.5">{event.relatedEntity.name}</p>
              </div>

              {event.relatedEntity.route && (
                <Button
                  variant="secondary"
                  size="sm"
                  leadingIcon={<ExternalLink className="w-3.5 h-3.5" />}
                  onClick={() => {
                    navigate(event.relatedEntity.route!)
                    onClose()
                  }}
                >
                  Open {event.relatedEntity.type === 'decision' ? 'Decision' : 'Record'}
                </Button>
              )}
            </div>
          </div>

          {/* Action & Full Description */}
          <div>
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-ws-500 mb-2">
              Action & Context
            </h4>
            <div className="p-4 bg-ws-50 rounded-xl border border-ws-100 space-y-2">
              <div className="flex items-center gap-1.5 text-ws-800 font-semibold">
                <FileText className="w-3.5 h-3.5 text-brand-600" />
                <span>Action: {event.action}</span>
              </div>
              <p className="text-ws-700 leading-relaxed">{event.fullDescription}</p>
            </div>
          </div>

          {/* State Diff: Previous Value -> New Value */}
          {(event.previousValue || event.newValue) && (
            <div>
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-ws-500 mb-2">
                State Transition Diff
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl border border-ws-200 bg-ws-50/70">
                  <span className="text-[10px] font-bold uppercase text-ws-400 block mb-1">
                    Previous Value
                  </span>
                  <p className="font-mono text-[11px] text-ws-700">
                    {event.previousValue || '—'}
                  </p>
                </div>
                <div className="p-3 rounded-xl border border-brand-200 bg-brand-50/30">
                  <span className="text-[10px] font-bold uppercase text-brand-600 block mb-1">
                    New Value
                  </span>
                  <p className="font-mono text-[11px] font-semibold text-brand-900">
                    {event.newValue || '—'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Decision Lifecycle Stepper (if applicable) */}
          {event.lifecycleSteps && event.lifecycleSteps.length > 0 && (
            <div>
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-ws-500 mb-3">
                Decision Lifecycle History ({event.relatedEntity.id})
              </h4>
              <div className="space-y-3 border-l-2 border-brand-200 ml-2 pl-4">
                {event.lifecycleSteps.map((st, idx) => (
                  <div key={idx} className="relative">
                    <div className="absolute -left-[21px] top-0.5 w-3 h-3 rounded-full bg-brand-600 ring-4 ring-white flex items-center justify-center">
                      <CheckCircle2 className="w-2.5 h-2.5 text-white" />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-ws-900">{st.step}</span>
                      <span className="text-[10px] font-mono text-ws-400">{st.timestamp}</span>
                    </div>
                    <p className="text-[11px] text-ws-600 mt-0.5">{st.note}</p>
                    <p className="text-[10px] text-ws-400 mt-0.5">Actor: {st.actor}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Technical Metadata (Demo IP) */}
          <div>
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-ws-500 mb-2">
              Technical Metadata (Demonstration Data)
            </h4>
            <div className="p-3 bg-ws-50 rounded-xl border border-ws-100 grid grid-cols-2 gap-3 text-[11px]">
              <div>
                <span className="text-ws-400 flex items-center gap-1">
                  <Globe className="w-3 h-3" /> Source IP (Demo)
                </span>
                <p className="font-mono font-semibold text-ws-800 mt-0.5">{event.ipAddress}</p>
              </div>
              <div>
                <span className="text-ws-400 flex items-center gap-1">
                  <Shield className="w-3 h-3" /> Event Key
                </span>
                <p className="font-mono font-semibold text-ws-800 mt-0.5">{event.eventType}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-ws-100 px-6 py-3.5 bg-ws-50 flex items-center justify-between">
          {event.relatedEntity.route ? (
            <Button
              variant="primary"
              size="sm"
              trailingIcon={<ArrowRight className="w-3.5 h-3.5" />}
              onClick={() => {
                navigate(event.relatedEntity.route!)
                onClose()
              }}
            >
              Navigate to {event.relatedEntity.id}
            </Button>
          ) : (
            <span className="text-xs text-ws-400 font-mono">Event: {event.id}</span>
          )}
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </>
  )
}
