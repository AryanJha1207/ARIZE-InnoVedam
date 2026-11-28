import React from 'react'
import { Search, X, CheckCheck } from 'lucide-react'
import { Tabs } from '@/components/ui/Tabs'
import { Button } from '@/components/ui/Button'
import type { NotificationRecord } from '../data'

export interface NotificationFilterState {
  category: string
  search: string
  priority: string
  readStatus: string
  ackStatus: string
  sort: 'newest' | 'oldest'
}

interface NotificationFiltersProps {
  notifications: NotificationRecord[]
  filters: NotificationFilterState
  selectedCount: number
  onChange: (next: NotificationFilterState) => void
  onClearFilters: () => void
  onMarkSelectedRead: () => void
  onClearSelection: () => void
}

export const NotificationFilters: React.FC<NotificationFiltersProps> = ({
  notifications,
  filters,
  selectedCount,
  onChange,
  onClearFilters,
  onMarkSelectedRead,
  onClearSelection,
}) => {
  const unreadCount = notifications.filter((n) => !n.read).length
  const countCat = (cat: string) => notifications.filter((n) => n.category === cat).length

  const tabs = [
    { key: 'all', label: 'All', badge: notifications.length },
    { key: 'unread', label: 'Unread', badge: unreadCount },
    { key: 'decision_update', label: 'Decision Updates', badge: countCat('decision_update') },
    { key: 'task_assignment', label: 'Task Assignments', badge: countCat('task_assignment') },
    { key: 'approval_request', label: 'Approval Requests', badge: countCat('approval_request') },
    { key: 'reversal_alert', label: 'Reversal Alerts', badge: countCat('reversal_alert') },
    {
      key: 'acknowledgement',
      label: 'Acknowledgements',
      badge: notifications.filter((n) => n.acknowledgementStatus !== 'not_required').length,
    },
  ]

  const hasActiveFilters =
    filters.category !== 'all' ||
    filters.search !== '' ||
    filters.priority !== 'all' ||
    filters.readStatus !== 'all' ||
    filters.ackStatus !== 'all' ||
    filters.sort !== 'newest'

  const selectClass =
    'h-8 px-2.5 rounded-lg border border-ws-200 bg-white text-xs font-medium text-ws-700 hover:border-ws-300 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500'

  return (
    <div className="bg-white border border-ws-200 rounded-xl mb-5 shadow-xs overflow-hidden">
      {/* Category Tabs */}
      <div className="px-4 pt-1 overflow-x-auto bg-ws-50/40">
        <Tabs
          tabs={tabs}
          activeKey={filters.category}
          onChange={(category) => onChange({ ...filters, category })}
          className="border-b-0 min-w-max"
        />
      </div>

      {/* Search & Filter Controls */}
      <div className="p-4 border-t border-ws-100 flex flex-col xl:flex-row xl:items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ws-400 pointer-events-none" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => onChange({ ...filters, search: e.target.value })}
            placeholder="Search notifications by title or description…"
            className="w-full h-8 pl-8 pr-3 rounded-lg border border-ws-200 bg-ws-50/50 text-xs text-ws-900 placeholder:text-ws-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by priority"
            value={filters.priority}
            onChange={(e) => onChange({ ...filters, priority: e.target.value })}
            className={selectClass}
          >
            <option value="all">All Priorities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <select
            aria-label="Filter by read status"
            value={filters.readStatus}
            onChange={(e) => onChange({ ...filters, readStatus: e.target.value })}
            className={selectClass}
          >
            <option value="all">Read &amp; Unread</option>
            <option value="unread">Unread Only</option>
            <option value="read">Read Only</option>
          </select>

          <select
            aria-label="Filter by acknowledgement status"
            value={filters.ackStatus}
            onChange={(e) => onChange({ ...filters, ackStatus: e.target.value })}
            className={selectClass}
          >
            <option value="all">All Acknowledgements</option>
            <option value="pending">Pending Acknowledgement</option>
            <option value="acknowledged">Acknowledged</option>
            <option value="not_required">No Ack Required</option>
          </select>

          <select
            aria-label="Sort notifications"
            value={filters.sort}
            onChange={(e) => onChange({ ...filters, sort: e.target.value as 'newest' | 'oldest' })}
            className={selectClass}
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
          </select>

          {hasActiveFilters && (
            <Button variant="ghost" size="sm" leadingIcon={<X size={13} />} onClick={onClearFilters}>
              Clear filters
            </Button>
          )}
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedCount > 0 && (
        <div className="px-4 py-2.5 bg-brand-50 border-t border-brand-100 flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-brand-800">
            {selectedCount} notification{selectedCount === 1 ? '' : 's'} selected
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              leadingIcon={<CheckCheck size={13} />}
              onClick={onMarkSelectedRead}
            >
              Mark Selected as Read
            </Button>
            <Button variant="secondary" size="sm" onClick={onClearSelection}>
              Clear Selection
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
