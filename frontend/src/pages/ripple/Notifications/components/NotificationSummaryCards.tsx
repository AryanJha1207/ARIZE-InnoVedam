import React from 'react'
import { Bell, MailOpen, AlertTriangle, CheckSquare } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { cn } from '@/lib/cn'
import type { NotificationRecord } from '../data'

interface NotificationSummaryCardsProps {
  notifications: NotificationRecord[]
}

export const NotificationSummaryCards: React.FC<NotificationSummaryCardsProps> = ({
  notifications,
}) => {
  const unreadCount = notifications.filter((n) => !n.read).length
  const highPriorityCount = notifications.filter(
    (n) => n.priority === 'critical' || n.priority === 'high'
  ).length
  const pendingAckCount = notifications.filter(
    (n) => n.acknowledgementStatus === 'pending'
  ).length

  const cards = [
    {
      label: 'Total Notifications',
      value: notifications.length,
      icon: Bell,
      iconBg: 'bg-brand-50 text-brand-600',
      sub: 'Demo notification feed',
    },
    {
      label: 'Unread Notifications',
      value: unreadCount,
      icon: MailOpen,
      iconBg: 'bg-violet-50 text-violet-600',
      sub: 'Require your review',
    },
    {
      label: 'High Priority',
      value: highPriorityCount,
      icon: AlertTriangle,
      iconBg: 'bg-danger-50 text-danger-600',
      sub: 'Critical & high urgency',
    },
    {
      label: 'Pending Acknowledgements',
      value: pendingAckCount,
      icon: CheckSquare,
      iconBg: 'bg-warning-50 text-warning-600',
      sub: 'Awaiting confirmation',
    },
  ]

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      {cards.map((c) => (
        <Card key={c.label} padding="md" className="hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-2.5">
            <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center', c.iconBg)}>
              <c.icon size={16} />
            </div>
            <span className="text-[11px] font-medium text-ws-400">{c.sub}</span>
          </div>
          <div className="text-2xl font-bold text-ws-900 tracking-tight">{c.value}</div>
          <div className="text-xs font-medium text-ws-500 mt-0.5">{c.label}</div>
        </Card>
      ))}
    </div>
  )
}
