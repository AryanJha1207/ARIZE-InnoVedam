import React from 'react'
import { Users, GitCommitHorizontal, GitBranch, Building2, AlertTriangle } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { cn } from '@/lib/cn'
import type { DecisionImpactScenario } from '../data'

interface ImpactSummaryCardsProps {
  scenario: DecisionImpactScenario
}

export const ImpactSummaryCards: React.FC<ImpactSummaryCardsProps> = ({ scenario }) => {
  const { metrics, status } = scenario
  const isReversed = status === 'reversed'

  const cards = [
    {
      label: 'Total Affected Stakeholders',
      value: metrics.totalStakeholders,
      icon: Users,
      iconBg: 'bg-brand-50 text-brand-600',
      sub: isReversed ? '0 active (reversed)' : 'Across all impact layers',
    },
    {
      label: 'Direct Impacts',
      value: metrics.directImpacts,
      icon: GitCommitHorizontal,
      iconBg: 'bg-info-50 text-info-600',
      sub: 'First-degree dependencies',
    },
    {
      label: 'Indirect Impacts',
      value: metrics.indirectImpacts,
      icon: GitBranch,
      iconBg: 'bg-violet-50 text-violet-600',
      sub: 'Downstream cascade',
    },
    {
      label: 'Affected Teams',
      value: metrics.affectedTeams,
      icon: Building2,
      iconBg: 'bg-success-50 text-success-600',
      sub: 'Operational units',
    },
    {
      label: 'Critical Impacts',
      value: metrics.criticalImpacts,
      icon: AlertTriangle,
      iconBg: 'bg-danger-50 text-danger-600',
      sub: 'High-priority attention',
    },
  ]

  return (
    <div className="mb-5">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {cards.map((c) => (
          <Card key={c.label} padding="md" className="hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-2.5">
              <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center', c.iconBg)}>
                <c.icon size={15} />
              </div>
              <span className="text-[11px] text-ws-400 font-medium">{c.sub}</span>
            </div>
            <div className="text-2xl font-bold text-ws-900 tracking-tight">{c.value}</div>
            <div className="text-xs font-medium text-ws-500 mt-0.5">{c.label}</div>
          </Card>
        ))}
      </div>
      <p className="text-[11px] text-ws-400 mt-2">
        Demonstration impact data — simulated frontend graph for exploration, separate from official challenge dataset results.
      </p>
    </div>
  )
}
