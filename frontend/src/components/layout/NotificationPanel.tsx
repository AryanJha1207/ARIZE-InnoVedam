import React from 'react'
import { useNavigate } from 'react-router'
import { X, Bell, CheckCircle2, AlertCircle, Info, Zap, Circle } from 'lucide-react'
import { useLayout } from '@/context/layout'
import { useRippleToast } from '@/context/toast'
import { useRippleStore } from '@/context/rippleStore'
import type { NotificationRecord } from '@/pages/ripple/Notifications/data'
import { cn } from '@/lib/cn'

const categoryConfig: Record<
  NotificationRecord['category'],
  { icon: React.FC<{ className?: string }>; iconClass: string }
> = {
  decision_update:  { icon: CheckCircle2, iconClass: 'text-success-600' },
  approval_request: { icon: Info,         iconClass: 'text-brand-600' },
  task_assignment:  { icon: Circle,       iconClass: 'text-violet-500' },
  reversal_alert:   { icon: AlertCircle,  iconClass: 'text-warning-600' },
  acknowledgement:  { icon: Zap,          iconClass: 'text-brand-500' },
}

const priorityBadge: Record<NotificationRecord['priority'], string> = {
  critical: 'bg-danger-100 text-danger-700',
  high:     'bg-danger-100 text-danger-700',
  medium:   'bg-warning-100 text-warning-700',
  low:      'bg-ws-100 text-ws-500',
}

export const NotificationPanel: React.FC = () => {
  const navigate = useNavigate()
  const { notificationPanelOpen, setNotificationPanelOpen } = useLayout()
  const { success } = useRippleToast()
  const { notifications, markNotificationRead, markAllNotificationsRead } = useRippleStore()

  const unread = notifications.filter((n) => !n.read)
  const read = notifications.filter((n) => n.read)

  const handleMarkAllRead = () => {
    markAllNotificationsRead()
    success('Notifications', 'All notifications marked as read.')
  }

  const handleItemClick = (n: NotificationRecord) => {
    markNotificationRead(n.id)
    setNotificationPanelOpen(false)
    if (n.relatedDecisionId) {
      navigate(`/decisions?decision=${encodeURIComponent(n.relatedDecisionId)}`)
    } else if (n.relatedTaskId) {
      navigate(`/my-tasks?task=${encodeURIComponent(n.relatedTaskId)}`)
    } else {
      navigate('/notifications')
    }
  }

  if (!notificationPanelOpen) return null

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/20 z-40"
        onClick={() => setNotificationPanelOpen(false)}
        aria-hidden="true"
      />

      {/* Panel */}
      <div
        className="rp-slide-in-right fixed top-0 right-0 h-screen w-full max-w-sm bg-white z-50 flex flex-col border-l border-ws-200"
        style={{ boxShadow: '-4px 0 24px rgb(0 0 0 / 0.09)' }}
        role="complementary"
        aria-label="Notifications panel"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 h-16 border-b border-ws-200 shrink-0">
          <div className="flex items-center gap-2">
            <Bell size={18} className="text-ws-700" />
            <h2 className="text-[15px] font-semibold text-ws-900">Notifications</h2>
            {unread.length > 0 && (
              <span className="bg-brand-500 text-white text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center">
                {unread.length}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {unread.length > 0 && (
              <button
                onClick={handleMarkAllRead}
                className="text-[12px] font-medium text-brand-600 hover:text-brand-700 transition-colors px-2 py-1 rounded hover:bg-brand-50"
              >
                Mark all read
              </button>
            )}
            <button
              onClick={() => setNotificationPanelOpen(false)}
              className="p-1.5 rounded-lg text-ws-400 hover:text-ws-600 hover:bg-ws-100 transition-colors"
              aria-label="Close notifications"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          {/* Unread */}
          {unread.length > 0 && (
            <div>
              <div className="px-5 py-3 bg-ws-50 border-b border-ws-100">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-ws-500">
                  New ({unread.length})
                </span>
              </div>
              <div className="divide-y divide-ws-100">
                {unread.map((n) => (
                  <NotificationItem key={n.id} notification={n} onClick={() => handleItemClick(n)} />
                ))}
              </div>
            </div>
          )}

          {/* Read */}
          {read.length > 0 && (
            <div>
              <div className="px-5 py-3 bg-ws-50 border-b border-ws-100">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-ws-500">
                  Earlier
                </span>
              </div>
              <div className="divide-y divide-ws-100">
                {read.map((n) => (
                  <NotificationItem key={n.id} notification={n} onClick={() => handleItemClick(n)} />
                ))}
              </div>
            </div>
          )}

          {notifications.length === 0 && (
            <div className="flex flex-col items-center justify-center h-48 text-ws-400">
              <Bell size={28} className="mb-3 text-ws-300" />
              <p className="text-[14px] font-medium">All caught up</p>
              <p className="text-[12px] mt-1">No new notifications.</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-ws-200 shrink-0">
          <button
            onClick={() => {
              setNotificationPanelOpen(false)
              navigate('/notifications')
            }}
            className="w-full text-center text-[13px] font-medium text-brand-600 hover:text-brand-700 transition-colors cursor-pointer"
          >
            View all in Notifications →
          </button>
        </div>
      </div>
    </>
  )
}

const NotificationItem: React.FC<{
  notification: NotificationRecord
  onClick: () => void
}> = ({ notification: n, onClick }) => {
  const cfg = categoryConfig[n.category]

  return (
    <div
      className={cn(
        'flex gap-3 px-5 py-4 cursor-pointer transition-colors duration-100',
        !n.read ? 'bg-brand-50/40 hover:bg-brand-50/70' : 'hover:bg-ws-50',
      )}
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onClick() }}
    >
      <div
        className={cn(
          'w-9 h-9 rounded-full flex items-center justify-center shrink-0 mt-0.5',
          !n.read ? 'bg-brand-100' : 'bg-ws-100',
        )}
      >
        <cfg.icon className={cn('w-4 h-4', !n.read ? cfg.iconClass : 'text-ws-400')} />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <p className={cn('text-[13px] leading-tight', n.read ? 'text-ws-700' : 'text-ws-900 font-semibold')}>
            {n.title}
          </p>
          {!n.read && <span className="w-2 h-2 bg-brand-500 rounded-full shrink-0 mt-1" />}
        </div>
        <p className="text-[12px] text-ws-500 mt-1 leading-relaxed line-clamp-2">{n.shortDescription}</p>
        <div className="flex items-center gap-2 mt-2">
          <span className="text-[11px] text-ws-400">{n.dateGroup}</span>
          <span className={cn('text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded', priorityBadge[n.priority])}>
            {n.priority}
          </span>
        </div>
      </div>
    </div>
  )
}
