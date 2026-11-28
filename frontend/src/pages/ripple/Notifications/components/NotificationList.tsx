import React from 'react'
import {
  Bell,
  FileCog,
  ListChecks,
  CheckCircle2,
  RotateCcw,
  ShieldAlert,
  Clock,
  Check,
} from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Badge, type BadgeVariant } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { cn } from '@/lib/cn'
import type {
  NotificationRecord,
  NotificationSeverity,
  NotificationPriority,
  DateGroup,
} from '../data'

const severityTreatment: Record<
  NotificationSeverity,
  { border: string; iconBg: string; badge: BadgeVariant; label: string }
> = {
  informational: {
    border: 'border-l-ws-300',
    iconBg: 'bg-ws-100 text-ws-600',
    badge: 'default',
    label: 'Informational',
  },
  important: {
    border: 'border-l-brand-500',
    iconBg: 'bg-brand-50 text-brand-600',
    badge: 'brand',
    label: 'Important',
  },
  urgent: {
    border: 'border-l-warning-500',
    iconBg: 'bg-warning-50 text-warning-600',
    badge: 'warning',
    label: 'Urgent',
  },
  critical: {
    border: 'border-l-danger-600',
    iconBg: 'bg-danger-50 text-danger-600',
    badge: 'danger',
    label: 'Critical',
  },
}

const priorityVariant: Record<NotificationPriority, BadgeVariant> = {
  critical: 'danger',
  high:     'warning',
  medium:   'info',
  low:      'default',
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

interface NotificationListProps {
  notifications: NotificationRecord[]
  selectedIds: Set<string>
  onToggleSelect: (id: string) => void
  onOpenDetail: (n: NotificationRecord) => void
  onAcknowledge: (n: NotificationRecord) => void
  onClearFilters: () => void
}

const DATE_GROUPS: DateGroup[] = ['Today', 'Yesterday', 'Earlier']

export const NotificationList: React.FC<NotificationListProps> = ({
  notifications,
  selectedIds,
  onToggleSelect,
  onOpenDetail,
  onAcknowledge,
  onClearFilters,
}) => {
  if (notifications.length === 0) {
    return (
      <Card padding="none">
        <EmptyState
          icon={Bell}
          title="No notifications match your filters"
          description="Try clearing your search or category filters to view all notifications."
          action={{ label: 'Clear filters', onClick: onClearFilters }}
        />
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {DATE_GROUPS.map((group) => {
        const items = notifications.filter((n) => n.dateGroup === group)
        if (items.length === 0) return null

        return (
          <div key={group}>
            <div className="flex items-center justify-between mb-2.5 px-1">
              <h2 className="text-xs font-semibold text-ws-500 uppercase tracking-wider">
                {group}
              </h2>
              <span className="text-xs text-ws-400">{items.length}</span>
            </div>

            <Card padding="none" className="divide-y divide-ws-100 overflow-hidden">
              {items.map((n) => {
                const sev = severityTreatment[n.severity]
                const isChecked = selectedIds.has(n.id)

                return (
                  <div
                    key={n.id}
                    onClick={() => onOpenDetail(n)}
                    className={cn(
                      'flex items-start gap-3.5 px-4 py-4 border-l-4 transition-colors cursor-pointer',
                      sev.border,
                      !n.read ? 'bg-brand-50/35 hover:bg-brand-50/60' : 'bg-white hover:bg-ws-50'
                    )}
                  >
                    {/* Checkbox */}
                    <div className="pt-1" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => onToggleSelect(n.id)}
                        aria-label={`Select ${n.title}`}
                        className="w-4 h-4 rounded border-ws-300 text-brand-600 focus:ring-brand-500 cursor-pointer"
                      />
                    </div>

                    {/* Category Icon */}
                    <div
                      className={cn(
                        'w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5',
                        sev.iconBg
                      )}
                    >
                      {n.category === 'decision_update' && <FileCog size={16} />}
                      {n.category === 'task_assignment' && <ListChecks size={16} />}
                      {n.category === 'approval_request' && <ShieldAlert size={16} />}
                      {n.category === 'reversal_alert' && <RotateCcw size={16} />}
                      {n.category === 'acknowledgement' && <CheckCircle2 size={16} />}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-3 flex-wrap">
                        <div className="flex items-center gap-2 flex-wrap">
                          {!n.read && (
                            <span
                              className="w-2 h-2 rounded-full bg-brand-600 shrink-0"
                              title="Unread"
                            />
                          )}
                          <span
                            className={cn(
                              'text-sm text-ws-900',
                              !n.read ? 'font-semibold' : 'font-medium'
                            )}
                          >
                            {n.title}
                          </span>
                          <Badge variant={sev.badge} size="sm">
                            {sev.label}
                          </Badge>
                          <Badge variant={priorityVariant[n.priority]} size="sm">
                            {n.priority}
                          </Badge>
                          {n.isReversedDecision && (
                            <Badge variant="danger" size="sm">
                              Reversed Decision
                            </Badge>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 text-xs text-ws-400 whitespace-nowrap">
                          <Clock size={12} />
                          <span>{formatTime(n.timestamp)}</span>
                        </div>
                      </div>

                      <p className="text-xs text-ws-600 mt-1 leading-relaxed">
                        {n.shortDescription}
                      </p>

                      {/* Metadata & Inline Ack */}
                      <div className="flex flex-wrap items-center justify-between gap-2 mt-2.5">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-ws-500">
                          <span>
                            From <strong className="text-ws-700">{n.sender}</strong>
                          </span>
                          {n.relatedDecisionId && (
                            <span className="px-2 py-0.5 rounded-md bg-brand-50 text-brand-700 font-mono font-semibold">
                              {n.relatedDecisionId}
                            </span>
                          )}
                          {n.relatedTaskId && (
                            <span className="px-2 py-0.5 rounded-md bg-violet-50 text-violet-700 font-mono font-semibold">
                              {n.relatedTaskId}
                            </span>
                          )}
                          <span className="text-ws-400">
                            · {n.read ? 'Read' : 'Unread'}
                          </span>
                        </div>

                        <div
                          className="flex items-center gap-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {n.acknowledgementStatus === 'pending' && (
                            <Button
                              variant="secondary"
                              size="sm"
                              leadingIcon={<Check size={12} />}
                              onClick={() => onAcknowledge(n)}
                            >
                              Acknowledge
                            </Button>
                          )}
                          {n.acknowledgementStatus === 'acknowledged' && (
                            <Badge variant="success" size="sm">
                              Acknowledged
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </Card>
          </div>
        )
      })}
    </div>
  )
}
