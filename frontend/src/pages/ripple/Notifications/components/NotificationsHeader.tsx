import React from 'react'
import { CheckCheck, SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/Button'

interface NotificationsHeaderProps {
  unreadCount: number
  onMarkAllRead: () => void
  onOpenPreferences: () => void
}

export const NotificationsHeader: React.FC<NotificationsHeaderProps> = ({
  unreadCount,
  onMarkAllRead,
  onOpenPreferences,
}) => (
  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-6">
    <div>
      <h1 className="text-2xl font-semibold text-ws-900 tracking-tight">
        Notification Center
      </h1>
      <p className="text-sm text-ws-500 mt-1 max-w-2xl">
        Stay informed about decisions, operational changes and responsibilities that require your attention.
      </p>
    </div>

    <div className="flex items-center gap-2 shrink-0">
      <Button
        variant="secondary"
        size="sm"
        leadingIcon={<SlidersHorizontal size={14} />}
        onClick={onOpenPreferences}
      >
        Preferences
      </Button>
      <Button
        variant="primary"
        size="sm"
        leadingIcon={<CheckCheck size={14} />}
        onClick={onMarkAllRead}
        disabled={unreadCount === 0}
      >
        Mark All as Read
      </Button>
    </div>
  </div>
)
