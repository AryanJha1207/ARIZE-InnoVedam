import React from 'react'
import { CheckSquare, Clock, AlertCircle, TrendingUp, Zap, BarChart2 } from 'lucide-react'
import type { PersonalMetrics } from '../data'

interface Props {
  metrics: PersonalMetrics
}

const MetricCard: React.FC<{
  icon: React.FC<{ className?: string }>
  label: string
  value: string | number
  sub?: string
  accent?: string
}> = ({ icon: Icon, label, value, sub, accent = 'text-brand-600' }) => (
  <div className="bg-white rounded-xl border border-ws-100 p-5 flex items-start gap-4 shadow-sm">
    <div className={`mt-0.5 rounded-lg p-2 ${accent.replace('text-', 'bg-').replace('600', '50')}`}>
      <Icon className={`w-5 h-5 ${accent}`} />
    </div>
    <div>
      <p className="text-xs text-ws-500 font-medium uppercase tracking-wide">{label}</p>
      <p className="text-2xl font-bold text-ws-900 mt-0.5">{value}</p>
      {sub && <p className="text-xs text-ws-400 mt-0.5">{sub}</p>}
    </div>
  </div>
)

export const TaskMetricCards: React.FC<Props> = ({ metrics }) => (
  <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
    <MetricCard
      icon={CheckSquare}
      label="Completed"
      value={metrics.completed}
      sub={`of ${metrics.totalAssigned} assigned`}
      accent="text-green-600"
    />
    <MetricCard
      icon={Clock}
      label="In Progress"
      value={metrics.inProgress}
      sub="actively working"
      accent="text-blue-600"
    />
    <MetricCard
      icon={AlertCircle}
      label="Overdue"
      value={metrics.overdue}
      sub="needs attention"
      accent="text-red-600"
    />
    <MetricCard
      icon={TrendingUp}
      label="Completion Rate"
      value={`${metrics.completionRate}%`}
      sub="this month"
      accent="text-brand-600"
    />
    <MetricCard
      icon={Zap}
      label="Avg Response"
      value={`${metrics.avgResponseHours}h`}
      sub="time-to-start"
      accent="text-violet-600"
    />
    <MetricCard
      icon={BarChart2}
      label="Decisions"
      value={metrics.decisionsContributed}
      sub="contributed to"
      accent="text-amber-600"
    />
  </div>
)
