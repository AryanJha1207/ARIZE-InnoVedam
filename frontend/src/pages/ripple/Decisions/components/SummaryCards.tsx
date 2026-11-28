import React from 'react'
import { FileCog, FileEdit, Clock, CheckCircle2, RotateCcw } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { cn } from '@/lib/cn'
import type { DecisionRecord, DecisionStatus } from '../data'

interface SummaryCardsProps {
  decisions: DecisionRecord[]
  activeStatusFilter: string
  onSelectStatus: (status: string) => void
}

export const SummaryCards: React.FC<SummaryCardsProps> = ({
  decisions,
  activeStatusFilter,
  onSelectStatus,
}) => {
  const countByStatus = (status: DecisionStatus) =>
    decisions.filter((d) => d.status === status).length

  const cards = [
    {
      key: 'all',
      label: 'Total Decisions',
      value: decisions.length,
      icon: FileCog,
      iconBg: 'bg-brand-50 text-brand-600',
      sub: 'All tracked records',
    },
    {
      key: 'draft',
      label: 'Draft Decisions',
      value: countByStatus('draft'),
      icon: FileEdit,
      iconBg: 'bg-ws-100 text-ws-600',
      sub: 'Not yet active',
    },
    {
      key: 'pending_approval',
      label: 'Pending Approval',
      value: countByStatus('pending_approval'),
      icon: Clock,
      iconBg: 'bg-violet-50 text-violet-600',
      sub: 'Awaiting sign-off',
    },
    {
      key: 'approved',
      label: 'Approved Decisions',
      value: countByStatus('approved'),
      icon: CheckCircle2,
      iconBg: 'bg-success-50 text-success-600',
      sub: 'Active in organisation',
    },
    {
      key: 'reversed',
      label: 'Reversed Decisions',
      value: countByStatus('reversed'),
      icon: RotateCcw,
      iconBg: 'bg-danger-50 text-danger-600',
      sub: 'Rolled back',
    },
  ]

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-6">
      {cards.map((c) => {
        const isSelected = activeStatusFilter === c.key
        return (
          <Card
            key={c.key}
            padding="md"
            onClick={() => onSelectStatus(c.key === activeStatusFilter && c.key !== 'all' ? 'all' : c.key)}
            className={cn(
              'transition-all hover:shadow-md',
              isSelected && c.key !== 'all' && 'ring-2 ring-brand-500/40 border-brand-400'
            )}
          >
            <div className="flex items-center justify-between mb-3">
              <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center', c.iconBg)}>
                <c.icon size={17} />
              </div>
              <span className="text-[11px] font-medium text-ws-400">{c.sub}</span>
            </div>
            <div className="text-2xl font-bold text-ws-900 tracking-tight">{c.value}</div>
            <div className="text-xs font-medium text-ws-500 mt-0.5">{c.label}</div>
          </Card>
        )
      })}
    </div>
  )
}
