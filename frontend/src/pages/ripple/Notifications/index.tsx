import React, { useState, useMemo } from 'react'
import { useNavigate } from 'react-router'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { useRippleToast } from '@/context/toast'
import {
  initialNotifications,
  DEFAULT_PREFERENCES,
  type NotificationRecord,
  type NotificationPreferences,
} from './data'
import { NotificationsHeader } from './components/NotificationsHeader'
import { NotificationSummaryCards } from './components/NotificationSummaryCards'
import {
  NotificationFilters,
  type NotificationFilterState,
} from './components/NotificationFilters'
import { NotificationList } from './components/NotificationList'
import { NotificationDetailDrawer } from './components/NotificationDetailDrawer'
import { PreferencesModal } from './components/PreferencesModal'

const PREFS_STORAGE_KEY = 'ripple_notification_prefs'

const DEFAULT_FILTERS: NotificationFilterState = {
  category: 'all',
  search: '',
  priority: 'all',
  readStatus: 'all',
  ackStatus: 'all',
  sort: 'newest',
}

function loadPreferences(): NotificationPreferences {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY)
    if (!raw) return DEFAULT_PREFERENCES
    return { ...DEFAULT_PREFERENCES, ...JSON.parse(raw) }
  } catch {
    return DEFAULT_PREFERENCES
  }
}

const Notifications: React.FC = () => {
  const navigate = useNavigate()
  const toast = useRippleToast()

  const [notifications, setNotifications] = useState<NotificationRecord[]>(initialNotifications)
  const [filters, setFilters] = useState<NotificationFilterState>(DEFAULT_FILTERS)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [detailId, setDetailId] = useState<string | null>(null)
  const [prefsOpen, setPrefsOpen] = useState(false)
  const [preferences, setPreferences] = useState<NotificationPreferences>(loadPreferences)
  const [confirmMarkAllOpen, setConfirmMarkAllOpen] = useState(false)

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  )

  const activeDetail = useMemo(
    () => notifications.find((n) => n.id === detailId) ?? null,
    [notifications, detailId]
  )

  const filteredNotifications = useMemo(() => {
    const q = filters.search.trim().toLowerCase()

    const list = notifications.filter((n) => {
      if (filters.category === 'unread' && n.read) return false
      if (filters.category === 'acknowledgement' && n.acknowledgementStatus === 'not_required')
        return false
      if (
        filters.category !== 'all' &&
        filters.category !== 'unread' &&
        filters.category !== 'acknowledgement' &&
        n.category !== filters.category
      ) {
        return false
      }

      if (q) {
        const match =
          n.title.toLowerCase().includes(q) ||
          n.shortDescription.toLowerCase().includes(q) ||
          (n.relatedDecisionId ?? '').toLowerCase().includes(q)
        if (!match) return false
      }

      if (filters.priority !== 'all' && n.priority !== filters.priority) return false
      if (filters.readStatus === 'unread' && n.read) return false
      if (filters.readStatus === 'read' && !n.read) return false
      if (filters.ackStatus !== 'all' && n.acknowledgementStatus !== filters.ackStatus)
        return false

      return true
    })

    return [...list].sort((a, b) => {
      const cmp = a.timestamp.localeCompare(b.timestamp)
      return filters.sort === 'newest' ? -cmp : cmp
    })
  }, [notifications, filters])

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleMarkOneRead = (n: NotificationRecord) => {
    setNotifications((prev) =>
      prev.map((item) => (item.id === n.id ? { ...item, read: true } : item))
    )
    toast.success('Marked as read', n.title)
  }

  const handleAcknowledge = (n: NotificationRecord) => {
    const nowIso = new Date().toISOString()
    setNotifications((prev) =>
      prev.map((item) =>
        item.id === n.id
          ? {
              ...item,
              read: true,
              acknowledgementStatus: 'acknowledged',
              acknowledgedAt: nowIso,
            }
          : item
      )
    )
    toast.success('Notification acknowledged', `${n.id} confirmed and recorded.`)
  }

  const handleMarkSelectedRead = () => {
    if (selectedIds.size === 0) return
    const count = selectedIds.size
    setNotifications((prev) =>
      prev.map((item) => (selectedIds.has(item.id) ? { ...item, read: true } : item))
    )
    setSelectedIds(new Set())
    toast.success('Marked as read', `${count} selected notifications marked as read.`)
  }

  const handleConfirmMarkAllRead = () => {
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })))
    setSelectedIds(new Set())
    setConfirmMarkAllOpen(false)
    toast.success('All caught up', 'All notifications marked as read.')
  }

  const handleSavePreferences = (next: NotificationPreferences) => {
    setPreferences(next)
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next))
    } catch {
      // ignore storage errors
    }
    toast.success('Preferences saved', 'Your notification preferences have been updated.')
  }

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-6">
      <NotificationsHeader
        unreadCount={unreadCount}
        onMarkAllRead={() => setConfirmMarkAllOpen(true)}
        onOpenPreferences={() => setPrefsOpen(true)}
      />

      <NotificationSummaryCards notifications={notifications} />

      <NotificationFilters
        notifications={notifications}
        filters={filters}
        selectedCount={selectedIds.size}
        onChange={setFilters}
        onClearFilters={() => setFilters(DEFAULT_FILTERS)}
        onMarkSelectedRead={handleMarkSelectedRead}
        onClearSelection={() => setSelectedIds(new Set())}
      />

      <NotificationList
        notifications={filteredNotifications}
        selectedIds={selectedIds}
        onToggleSelect={handleToggleSelect}
        onOpenDetail={(n) => setDetailId(n.id)}
        onAcknowledge={handleAcknowledge}
        onClearFilters={() => setFilters(DEFAULT_FILTERS)}
      />

      <NotificationDetailDrawer
        notification={activeDetail}
        onClose={() => setDetailId(null)}
        onMarkRead={handleMarkOneRead}
        onAcknowledge={handleAcknowledge}
        onOpenDecision={(decisionId) =>
          navigate(`/decisions?decision=${encodeURIComponent(decisionId)}`)
        }
        onOpenTask={(taskId) => navigate(`/my-tasks?task=${encodeURIComponent(taskId)}`)}
      />

      <PreferencesModal
        open={prefsOpen}
        preferences={preferences}
        onClose={() => setPrefsOpen(false)}
        onSave={handleSavePreferences}
      />

      <ConfirmDialog
        open={confirmMarkAllOpen}
        onClose={() => setConfirmMarkAllOpen(false)}
        onConfirm={handleConfirmMarkAllRead}
        title="Mark All Notifications as Read?"
        message={`This will mark all ${unreadCount} unread notifications as read.`}
        confirmLabel="Mark All as Read"
      />
    </div>
  )
}

export default Notifications
