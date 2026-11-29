import React from 'react'
import { useNavigate } from 'react-router'
import useSWR from 'swr'
import { Bell, X } from 'lucide-react'
import { useLayout } from '@/context/layout'
import { useSession } from '@/state/user'
import { api } from '@/api/client'
import { Redacted, StatusBadge } from '@/components/ui'

export const NotificationPanel: React.FC = () => {
  const navigate = useNavigate()
  const { notificationPanelOpen, setNotificationPanelOpen } = useLayout()
  const { user } = useSession()
  const { data: notifications = [] } = useSWR(
    notificationPanelOpen && user ? ['notifications', user.employee_id] : null,
    () => api.listNotifications({ mine: true }),
    { refreshInterval: 15000 }
  )

  if (!notificationPanelOpen) return null
  const sorted = [...notifications].sort((left, right) => (right.created_at ?? '').localeCompare(left.created_at ?? ''))
  const openNotification = (id: string, decisionId: string, kind: string) => {
    setNotificationPanelOpen(false)
    navigate(kind === 'correction'
      ? `/decisions?decision=${encodeURIComponent(decisionId)}`
      : `/my-tasks?task=${encodeURIComponent(id)}`)
  }

  return <>
    <div className="fixed inset-0 z-40 bg-black/20" onClick={() => setNotificationPanelOpen(false)} aria-hidden="true" />
    <aside className="rp-slide-in-right fixed right-0 top-0 z-50 flex h-screen w-full max-w-sm flex-col border-l border-ws-200 bg-white" aria-label="Notifications panel">
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-ws-200 px-5">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ws-900"><Bell size={18} />Notifications <span className="text-xs font-normal text-ws-500">{sorted.filter((item) => item.status === 'Pending').length} pending</span></h2>
        <button onClick={() => setNotificationPanelOpen(false)} className="rounded-lg p-1.5 text-ws-400 hover:bg-ws-100" aria-label="Close notifications"><X size={16} /></button>
      </header>
      <div className="flex-1 overflow-y-auto divide-y divide-ws-100">
        {sorted.map((item) => <button key={item.notification_id} onClick={() => openNotification(item.notification_id, item.decision_id, item.kind)} className="block w-full px-5 py-4 text-left hover:bg-ws-50">
          <div className="flex items-start justify-between gap-3">
            <span className="text-sm font-medium text-ws-800">{item.content.redacted ? <Redacted /> : item.content.message ?? 'Notification content unavailable'}</span>
            <StatusBadge size="sm" tone={item.status === 'Pending' ? 'warning' : item.status === 'Blocked' ? 'danger' : 'neutral'}>{item.status}</StatusBadge>
          </div>
          <p className="mt-1 text-xs text-ws-500">Decision {item.decision_id}{item.created_at ? ` · ${item.created_at}` : ''}</p>
        </button>)}
        {sorted.length === 0 && <div className="px-5 py-12 text-center text-sm text-ws-500">No notifications for this employee.</div>}
      </div>
      <footer className="border-t border-ws-200 px-5 py-4"><button onClick={() => { setNotificationPanelOpen(false); navigate('/notifications') }} className="w-full text-center text-sm font-medium text-brand-600 hover:text-brand-700">Open notifications inbox →</button></footer>
    </aside>
  </>
}
