import React from 'react'
import {
  Check,
  MailOpen,
  FileCog,
  ListChecks,
  Lock,
  Clock,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react'
import { Drawer } from '@/components/ui/Drawer'
import { Badge, type BadgeVariant } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import type { NotificationRecord, NotificationPriority } from '../data'

const priorityVariant: Record<NotificationPriority, BadgeVariant> = {
  critical: 'danger',
  high:     'warning',
  medium:   'info',
  low:      'default',
}

function formatDateTime(iso?: string): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

interface NotificationDetailDrawerProps {
  notification: NotificationRecord | null
  onClose: () => void
  onMarkRead: (n: NotificationRecord) => void
  onAcknowledge: (n: NotificationRecord) => void
  onOpenDecision: (decisionId: string) => void
  onOpenTask: (taskId: string) => void
}

export const NotificationDetailDrawer: React.FC<NotificationDetailDrawerProps> = ({
  notification,
  onClose,
  onMarkRead,
  onAcknowledge,
  onOpenDecision,
  onOpenTask,
}) => {
  if (!notification) return null

  return (
    <Drawer
      open={true}
      onClose={onClose}
      title={notification.title}
      subtitle={`${notification.id} · ${formatDateTime(notification.timestamp)}`}
      width="max-w-lg"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 w-full">
          <div className="flex items-center gap-2 flex-wrap">
            {notification.relatedDecisionId && (
              <Button
                variant="secondary"
                size="sm"
                leadingIcon={<FileCog size={13} />}
                onClick={() => onOpenDecision(notification.relatedDecisionId!)}
              >
                Open Related Decision
              </Button>
            )}
            {notification.relatedTaskId && (
              <Button
                variant="secondary"
                size="sm"
                leadingIcon={<ListChecks size={13} />}
                onClick={() => onOpenTask(notification.relatedTaskId!)}
              >
                Open Related Task
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!notification.read && (
              <Button
                variant="secondary"
                size="sm"
                leadingIcon={<MailOpen size={13} />}
                onClick={() => onMarkRead(notification)}
              >
                Mark as Read
              </Button>
            )}
            {notification.acknowledgementStatus === 'pending' && (
              <Button
                variant="primary"
                size="sm"
                leadingIcon={<Check size={13} />}
                onClick={() => onAcknowledge(notification)}
              >
                Acknowledge
              </Button>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Badges */}
        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant={priorityVariant[notification.priority]}>
            {notification.priority.toUpperCase()} Priority
          </Badge>
          <Badge variant={notification.read ? 'default' : 'brand'} dot>
            {notification.read ? 'Read' : 'Unread'}
          </Badge>
          <Badge variant="default">
            <Lock size={11} />
            {notification.confidentiality}
          </Badge>
          {notification.isReversedDecision && (
            <Badge variant="danger">Reversed Decision</Badge>
          )}
        </div>

        {/* Reversed banner */}
        {notification.isReversedDecision && (
          <div className="rounded-lg bg-danger-50 border border-danger-100 px-3.5 py-2.5 text-xs text-danger-700 flex items-start gap-2">
            <AlertTriangle size={14} className="shrink-0 mt-0.5" />
            <span>
              This alert references reversed decision{' '}
              <strong>{notification.relatedDecisionId}</strong>. Previous rollout actions are halted.
            </span>
          </div>
        )}

        {/* Full Message */}
        <div>
          <h4 className="text-xs font-semibold text-ws-400 uppercase tracking-wider mb-1.5">
            Notification Message
          </h4>
          <p className="text-sm text-ws-700 leading-relaxed bg-ws-50 border border-ws-100 rounded-xl p-3.5">
            {notification.fullMessage}
          </p>
        </div>

        {/* Metadata */}
        <div className="rounded-xl border border-ws-200 divide-y divide-ws-100 text-xs">
          <MetaRow label="Sender" value={`${notification.sender} (${notification.senderRole})`} />
          <MetaRow label="Recipient" value={notification.recipient} />
          <MetaRow label="Timestamp" value={formatDateTime(notification.timestamp)} />
          {notification.relatedDecisionId && (
            <MetaRow
              label="Related Decision"
              value={`${notification.relatedDecisionId} — ${notification.relatedDecisionTitle ?? ''}`}
            />
          )}
          {notification.relatedTaskId && (
            <MetaRow
              label="Related Task"
              value={`${notification.relatedTaskId} — ${notification.relatedTaskTitle ?? ''}`}
            />
          )}
        </div>

        {/* Required Action */}
        {notification.requiredAction && (
          <div>
            <h4 className="text-xs font-semibold text-ws-400 uppercase tracking-wider mb-1.5">
              Required Action
            </h4>
            <div className="rounded-lg bg-brand-50/70 border border-brand-100 px-3.5 py-2.5 text-xs text-brand-900">
              {notification.requiredAction}
            </div>
          </div>
        )}

        {/* Acknowledgement Status */}
        <div>
          <h4 className="text-xs font-semibold text-ws-400 uppercase tracking-wider mb-1.5">
            Acknowledgement Status
          </h4>
          {notification.acknowledgementStatus === 'acknowledged' && (
            <div className="rounded-lg bg-success-50 border border-success-100 px-3.5 py-2.5 text-xs text-success-700 flex items-center gap-2">
              <CheckCircle2 size={14} className="shrink-0" />
              <span>
                Acknowledged on <strong>{formatDateTime(notification.acknowledgedAt)}</strong>
              </span>
            </div>
          )}
          {notification.acknowledgementStatus === 'pending' && (
            <div className="rounded-lg bg-warning-50 border border-warning-100 px-3.5 py-2.5 text-xs text-warning-700 flex items-center gap-2">
              <Clock size={14} className="shrink-0" />
              <span>Pending your acknowledgement.</span>
            </div>
          )}
          {notification.acknowledgementStatus === 'not_required' && (
            <div className="rounded-lg bg-ws-50 border border-ws-200 px-3.5 py-2.5 text-xs text-ws-500">
              No formal acknowledgement required for this notification.
            </div>
          )}
        </div>
      </div>
    </Drawer>
  )
}

const MetaRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="flex items-start justify-between gap-4 px-3.5 py-2.5">
    <span className="text-ws-400 font-medium shrink-0">{label}</span>
    <span className="text-ws-800 font-semibold text-right">{value}</span>
  </div>
)
