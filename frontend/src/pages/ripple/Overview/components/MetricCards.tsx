import React from 'react'
import {
  FileCog, Users, BellRing, AlertTriangle,
  RotateCcw, Heart, TrendingUp, TrendingDown, Minus,
} from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { AnimatedNumber } from '@/components/ui/Motion'
import type { DashboardMetrics } from '../data'
import { cn } from '@/lib/cn'

interface MetricCardProps {
  icon: React.ReactNode
  label: string
  value: string | number
  trend: number
  trendLabel: string
  accent: 'blue' | 'violet' | 'amber' | 'red' | 'green' | 'teal'
  extra?: React.ReactNode
}

const accentMap = {
  blue:   { bg: 'bg-brand-50',   icon: 'text-brand-600',   bar: 'bg-brand-500' },
  violet: { bg: 'bg-violet-50',  icon: 'text-violet-600',  bar: 'bg-violet-500' },
  amber:  { bg: 'bg-warning-50', icon: 'text-warning-600', bar: 'bg-warning-500' },
  red:    { bg: 'bg-danger-50',  icon: 'text-danger-600',  bar: 'bg-danger-500' },
  green:  { bg: 'bg-success-50', icon: 'text-success-600', bar: 'bg-success-500' },
  teal:   { bg: 'bg-info-50',    icon: 'text-info-600',    bar: 'bg-info-500' },
}

const MetricCard: React.FC<MetricCardProps> = ({
  icon, label, value, trend, trendLabel, accent, extra
}) => {
  const a = accentMap[accent]
  const isPositive = trend > 0
  const isNeutral  = trend === 0
  const TrendIcon  = isNeutral ? Minus : isPositive ? TrendingUp : TrendingDown
  const trendColor = isNeutral
    ? 'text-ws-400'
    : isPositive
    ? 'text-success-600'
    : 'text-danger-600'

  return (
    <Card padding="md" className="h-full flex flex-col justify-between gap-3 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between">
        <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center shrink-0', a.bg)}>
          <span className={a.icon}>{icon}</span>
        </div>
        <div className={cn('flex items-center gap-1 text-xs font-medium tabular-nums', trendColor)}>
          <TrendIcon size={12} />
          <span>{isPositive ? '+' : ''}{trend}%</span>
        </div>
      </div>

      <div>
        <div className="text-2xl font-bold text-ws-900 tracking-tight tabular-nums">
          <AnimatedNumber value={value} />
        </div>
        <div className="text-xs font-medium text-ws-500 mt-0.5">{label}</div>
      </div>

      {extra && <div>{extra}</div>}

      <div className="text-xs text-ws-400 flex items-center gap-1 pt-2 border-t border-ws-100">
        <span>{trendLabel}</span>
      </div>
    </Card>
  )
}

interface HealthBarProps { score: number }
const HealthBar: React.FC<HealthBarProps> = ({ score }) => (
  <div className="space-y-1">
    <div className="h-1.5 bg-ws-100 rounded-full overflow-hidden">
      <div
        className={cn('h-full rounded-full transition-all duration-700', score >= 80 ? 'bg-success-500' : score >= 60 ? 'bg-warning-500' : 'bg-danger-500')}
        style={{ width: `${score}%` }}
      />
    </div>
    <div className="text-xs text-ws-400">Health score</div>
  </div>
)

interface MetricCardsProps { metrics: DashboardMetrics }
export const MetricCards: React.FC<MetricCardsProps> = ({ metrics: m }) => (
  <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-4 mb-6">
    <MetricCard
      icon={<FileCog size={16} />}
      label="Active Decisions"
      value={m.activeDecisions.value}
      trend={m.activeDecisions.trend}
      trendLabel={m.activeDecisions.trendLabel}
      accent="blue"
    />
    <MetricCard
      icon={<Users size={16} />}
      label="Stakeholders Affected"
      value={m.stakeholdersAffected.value}
      trend={m.stakeholdersAffected.trend}
      trendLabel={m.stakeholdersAffected.trendLabel}
      accent="violet"
    />
    <MetricCard
      icon={<BellRing size={16} />}
      label="Pending Acknowledgements"
      value={m.pendingAcknowledgements.value}
      trend={m.pendingAcknowledgements.trend}
      trendLabel={m.pendingAcknowledgements.trendLabel}
      accent="amber"
    />
    <MetricCard
      icon={<AlertTriangle size={16} />}
      label="Critical Unresolved"
      value={m.criticalUnresolved.value}
      trend={m.criticalUnresolved.trend}
      trendLabel={m.criticalUnresolved.trendLabel}
      accent="red"
    />
    <MetricCard
      icon={<RotateCcw size={16} />}
      label="Reversed Decisions"
      value={m.reversedDecisions.value}
      trend={m.reversedDecisions.trend}
      trendLabel={m.reversedDecisions.trendLabel}
      accent="teal"
    />
    <MetricCard
      icon={<Heart size={16} />}
      label="Decision Health"
      value={m.decisionHealth.value}
      trend={m.decisionHealth.trend}
      trendLabel={m.decisionHealth.trendLabel}
      accent="green"
      extra={<HealthBar score={m.decisionHealth.score} />}
    />
  </div>
)
