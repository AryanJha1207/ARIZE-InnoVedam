import React from 'react'
import { ClipboardList, FileCog, ShieldCheck, RotateCcw, AlertOctagon } from 'lucide-react'
import type { AuditEventRecord } from '../data'

interface Props {
  events: AuditEventRecord[]
}

const MetricCard: React.FC<{
  icon: React.FC<{ className?: string }>
  label: string
  value: number
  sub: string
  accent: string
}> = ({ icon: Icon, label, value, sub, accent }) => (
  <div className="bg-white rounded-xl border border-ws-200 p-3.5 shadow-xs flex items-start gap-3">
    <div className={`p-2 rounded-lg shrink-0 ${accent}`}>
      <Icon className="w-4 h-4 text-current" />
    </div>
    <div className="min-w-0">
      <p className="text-[10.5px] font-semibold uppercase tracking-wide text-ws-500 leading-tight">{label}</p>
      <p className="text-2xl font-bold text-ws-900 mt-0.5 tabular-nums">{value}</p>
      <p className="text-[11px] text-ws-400 mt-0.5 leading-tight">{sub}</p>
    </div>
  </div>
)

export const AuditMetrics: React.FC<Props> = ({ events }) => {
  const totalEvents = events.length
  const decisionEvents = events.filter((e) => e.category === 'Decisions').length
  const accessChanges = events.filter(
    (e) => e.category === 'Access Control' || e.category === 'Confidentiality'
  ).length
  const reversalEvents = events.filter((e) => e.eventType === 'decision_reversed').length
  const criticalEvents = events.filter((e) => e.severity === 'critical').length

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3.5">
      <MetricCard
        icon={ClipboardList}
        label="Total Audit Events"
        value={totalEvents}
        sub="matching active view"
        accent="bg-brand-50 text-brand-600"
      />
      <MetricCard
        icon={FileCog}
        label="Decision Events"
        value={decisionEvents}
        sub="lifecycle & approvals"
        accent="bg-blue-50 text-blue-600"
      />
      <MetricCard
        icon={ShieldCheck}
        label="Access Changes"
        value={accessChanges}
        sub="RBAC & confidentiality"
        accent="bg-brand-50 text-brand-600"
      />
      <MetricCard
        icon={RotateCcw}
        label="Reversal Events"
        value={reversalEvents}
        sub="R5 rollbacks logged"
        accent="bg-amber-50 text-amber-600"
      />
      <MetricCard
        icon={AlertOctagon}
        label="Critical Events"
        value={criticalEvents}
        sub="high-scrutiny actions"
        accent="bg-red-50 text-red-600"
      />
    </div>
  )
}
