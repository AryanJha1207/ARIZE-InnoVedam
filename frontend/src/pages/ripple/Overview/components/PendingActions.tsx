import React from 'react'
import { Bell, AlertTriangle, Clock, CheckCircle2, FileSearch, ChevronRight } from 'lucide-react'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { useRippleToast } from '@/context/toast'
import { cn } from '@/lib/cn'
import type { PendingAction, ActionType } from '../data'

const typeConfig: Record<ActionType, {
  Icon: React.FC<{ size?: number; className?: string }>
  label: string
  bg: string
  iconColor: string
  action: string
}> = {
  acknowledgement:  { Icon: Bell,         label: 'Awaiting Ack',    bg: 'bg-warning-50', iconColor: 'text-warning-600', action: 'Send Reminder' },
  overdue_task:     { Icon: Clock,         label: 'Overdue Task',    bg: 'bg-danger-50',  iconColor: 'text-danger-600',  action: 'Reassign' },
  critical_impact:  { Icon: AlertTriangle, label: 'Critical Impact', bg: 'bg-danger-50',  iconColor: 'text-danger-600',  action: 'Resolve' },
  review_required:  { Icon: FileSearch,    label: 'Review Required', bg: 'bg-violet-50',  iconColor: 'text-violet-600',  action: 'Review' },
}

interface PendingActionsProps { data: PendingAction[] }

export const PendingActions: React.FC<PendingActionsProps> = ({ data }) => {
  const toast = useRippleToast()
  const [dismissed, setDismissed] = React.useState<Set<string>>(new Set())

  const visible = data.filter(a => !dismissed.has(a.id))

  const handleAction = (item: PendingAction) => {
    const cfg = typeConfig[item.type]
    toast.info(`${cfg.action} triggered`, `Action taken on ${item.decisionTitle}`)
    setDismissed(prev => new Set([...prev, item.id]))
  }

  return (
    <Card padding="none">
      <CardHeader className="px-5 pt-5 pb-4">
        <CardTitle>Pending Actions</CardTitle>
        <Badge variant="warning" size="sm">{visible.length} items</Badge>
      </CardHeader>

      <div className="divide-y divide-ws-50">
        {visible.length === 0 && (
          <div className="flex flex-col items-center gap-2 py-10">
            <CheckCircle2 size={28} className="text-success-400" />
            <p className="text-sm text-ws-500">All actions resolved</p>
          </div>
        )}
        {visible.map(item => {
          const cfg = typeConfig[item.type]
          return (
            <div key={item.id} className="flex items-start gap-3 px-5 py-4 hover:bg-ws-50 transition-colors">
              <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5', cfg.bg)}>
                <cfg.Icon size={15} className={cfg.iconColor} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-ws-700">{cfg.label}</span>
                  {item.overdue && <Badge variant="danger" size="sm">Overdue</Badge>}
                </div>
                <p className="text-sm text-ws-600 leading-snug mt-0.5">{item.description}</p>
                <div className="flex items-center gap-1 mt-1 text-xs text-ws-400">
                  <span className="font-medium text-brand-600">{item.decisionId}</span>
                  <ChevronRight size={11} />
                  <span className="truncate max-w-[200px]">{item.decisionTitle}</span>
                </div>
              </div>
              <Button
                variant={item.overdue ? 'danger' : 'secondary'}
                size="sm"
                onClick={() => handleAction(item)}
                className="shrink-0"
              >
                {typeConfig[item.type].action}
              </Button>
            </div>
          )
        })}
      </div>
    </Card>
  )
}
