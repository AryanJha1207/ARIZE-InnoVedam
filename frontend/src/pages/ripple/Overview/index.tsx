import React, { useMemo, useState } from 'react'
import useSWR from 'swr'
import { Link } from 'react-router'
import { Activity, Download, RefreshCw } from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, AreaChart, Area } from 'recharts'
import { api } from '@/api/client'
import { useSession } from '@/state/user'
import { Button, Card, Redacted, StatusBadge } from '@/components/ui'
import { EntityLink } from '@/components/ui/EntityLink'
import { ErrorBanner, SkeletonBlock } from '@/components/common'

const dateWindows = { '7d': 7, '30d': 30, '90d': 90, all: Infinity } as const
type DateWindow = keyof typeof dateWindows

function csvCell(value: string | number) { return `"${String(value).replace(/"/g, '""')}"` }

const Overview: React.FC = () => {
  const { user } = useSession()
  const [dateWindow, setDateWindow] = useState<DateWindow>('all')
  const { data: dashboard, error: dashboardError, mutate: refreshDashboard } = useSWR(user ? ['dashboard', user.employee_id] : null, () => api.getDashboard())
  const { data: notifications = [], error: notificationsError, mutate: refreshNotifications } = useSWR(user ? ['notifications', user.employee_id] : null, () => api.listNotifications({ mine: true }), { refreshInterval: 15000 })
  const { data: decisions = [], error: decisionsError, mutate: refreshDecisions } = useSWR(user ? ['decisions', user.employee_id] : null, () => api.listDecisions())
  const { data: audit = [], error: auditError, mutate: refreshAudit } = useSWR(user ? ['audit', user.employee_id] : null, () => api.getAudit({ limit: 10 }))
  const employeesSWR = useSWR(user ? 'employees' : null, () => api.getEmployees())
  const latest = [...decisions].filter((decision) => decision.status !== 'Draft').sort((left, right) => right.timestamp.localeCompare(left.timestamp))[0]
  const impactSWR = useSWR(latest ? ['decision-impact', latest.decision_id] : null, () => api.getDecision(latest!.decision_id))
  const errors = [dashboardError, notificationsError, decisionsError, auditError, employeesSWR.error, impactSWR.error].filter(Boolean)
  const refresh = () => Promise.all([refreshDashboard(), refreshNotifications(), refreshDecisions(), refreshAudit(), employeesSWR.mutate(), impactSWR.mutate()])

  const recentDecisions = useMemo(() => {
    const days = dateWindows[dateWindow]
    const cutoff = Number.isFinite(days) ? Date.now() - days * 86400000 : -Infinity
    return decisions.filter((decision) => new Date(decision.timestamp).getTime() >= cutoff)
      .sort((left, right) => right.timestamp.localeCompare(left.timestamp))
  }, [decisions, dateWindow])

  const impactByTeam = useMemo(() => {
    const counts = new Map<string, number>()
    for (const impact of impactSWR.data?.impact ?? []) {
      const team = employeesSWR.data?.find((employee) => employee.employee_id === impact.owner_id)?.team ?? 'Unknown team'
      counts.set(team, (counts.get(team) ?? 0) + 1)
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1])
  }, [impactSWR.data, employeesSWR.data])
  const activity = useMemo(() => {
    const groups = new Map<string, number>()
    for (const decision of recentDecisions) {
      const day = decision.timestamp.slice(0, 10)
      groups.set(day, (groups.get(day) ?? 0) + 1)
    }
    return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-14)
  }, [recentDecisions])
  const pending = notifications.filter((notification) => ['Pending', 'Blocked'].includes(notification.status))
  const statusData = Object.entries(dashboard?.decisions_by_status ?? {}).map(([name, value]) => ({ name, value }))
  const actionData = Object.entries(dashboard?.actions_by_status ?? {}).map(([name, value]) => ({ name, value }))
  const activityData = activity.map(([day, count]) => ({ day: day.slice(5), fullDay: day, count }))

  const exportCsv = () => {
    const lines = [['decision_id', 'timestamp', 'program_id', 'status', 'visibility', 'decision_text'], ...recentDecisions.map((decision) => [decision.decision_id, decision.timestamp, decision.program_id, decision.status, decision.visibility, decision.text])]
    const blob = new Blob([lines.map((row) => row.map(csvCell).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url; anchor.download = 'ripple-decisions.csv'; anchor.click(); URL.revokeObjectURL(url)
  }

  if (!dashboard && !errors.length) return <div className="mx-auto max-w-[1440px] space-y-4 px-4 py-6 sm:px-6"><SkeletonBlock height={44} /><SkeletonBlock height={160} /><SkeletonBlock height={280} /></div>

  return <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div><p className="text-xs font-semibold uppercase tracking-widest text-brand-600">Overview</p><h1 className="mt-1 text-2xl font-semibold text-ws-900">Live decision activity</h1></div>
      <div className="flex flex-wrap items-center gap-2"><select value={dateWindow} onChange={(event) => setDateWindow(event.target.value as DateWindow)} className="h-9 rounded-md border border-ws-200 bg-white px-3 text-sm"><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="90d">Last 90 days</option><option value="all">All time</option></select><Button variant="secondary" size="sm" leadingIcon={<RefreshCw size={14} />} onClick={() => void refresh()}>Refresh</Button><Button variant="secondary" size="sm" leadingIcon={<Download size={14} />} onClick={exportCsv}>Export CSV</Button></div>
    </header>
    {errors.map((error, index) => <ErrorBanner key={index} error={error} onRetry={() => void refresh()} />)}

    <section className="flex flex-wrap gap-2">
      <Link to="/decisions" className="rounded-md bg-brand-600 px-3 py-2 text-sm font-medium text-white">Create Decision</Link>
      <Link to="/impact-explorer" className="rounded-md border border-ws-200 bg-white px-3 py-2 text-sm text-ws-700">Explore Impacts</Link>
      <Link to="/audit-history" className="rounded-md border border-ws-200 bg-white px-3 py-2 text-sm text-ws-700">Open Audit Log</Link>
      <Link to="/employees" className="rounded-md border border-ws-200 bg-white px-3 py-2 text-sm text-ws-700">View Team Directory</Link>
    </section>

    <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {[
        ['Decisions', dashboard?.decisions_total ?? (dashboard?.decisions_by_status ? Object.values(dashboard.decisions_by_status).reduce((sum, count) => sum + count, 0) : 0)],
        ['Drafts held', dashboard?.drafts_held ?? 0],
        ['My pending actions', notifications.filter((item) => item.status === 'Pending').length],
        ['Open reviews', dashboard?.review_open ?? 0],
      ].map(([label, value]) => <Card key={label} padding="md"><p className="text-xs font-medium text-ws-500">{label}</p><p className="mt-2 text-2xl font-semibold text-ws-900">{value}</p></Card>)}
    </section>

    <section className="grid gap-4 lg:grid-cols-2">
      <Card padding="md">
        <h2 className="mb-3 font-semibold text-ws-900">Decisions by status</h2>
        <div className="h-48">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={statusData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
              <Bar dataKey="value" fill="#0d9488" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
      <Card padding="md">
        <h2 className="mb-3 font-semibold text-ws-900">My actions by status</h2>
        <div className="h-48">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={actionData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
              <Bar dataKey="value" fill="#0284c7" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </section>

    <section className="grid gap-4 lg:grid-cols-2">
      <Card padding="md">
        <h2 className="mb-3 flex items-center gap-2 font-semibold text-ws-900"><Activity size={16} />Decisions over time</h2>
        {activityData.length ? (
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={activityData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                <Area type="monotone" dataKey="count" stroke="#0d9488" fill="#ccfbf1" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : <p className="text-sm text-ws-500">No decisions in this date range.</p>}
      </Card>
      <Card padding="md"><h2 className="mb-4 font-semibold text-ws-900">Impact by team</h2>{impactSWR.isLoading ? <SkeletonBlock height={120} /> : impactByTeam.length ? impactByTeam.map(([team, count]) => <div key={team} className="flex justify-between border-b border-ws-100 py-2 text-sm"><span>{team}</span><span className="font-semibold">{count}</span></div>) : <p className="text-sm text-ws-500">No impact data for the latest processed decision.</p>}</Card>
    </section>

    <section className="grid gap-4 lg:grid-cols-2">
      <Card padding="md"><div className="mb-3 flex items-center justify-between"><h2 className="font-semibold text-ws-900">Recent decisions</h2><Link to="/decisions" className="text-xs text-brand-600">All decisions</Link></div><div className="divide-y divide-ws-100">{recentDecisions.slice(0, 8).map((decision) => <div key={decision.decision_id} className="flex items-start justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate text-sm font-medium text-ws-800">{decision.text === 'Confidential decision' ? <Redacted /> : decision.text}</p><div className="mt-1 flex items-center gap-2 text-xs text-ws-500"><EntityLink kind="decision" id={decision.decision_id} /><span>{decision.program_id} · {decision.timestamp}</span></div></div><StatusBadge size="sm">{decision.status}</StatusBadge></div>)}</div></Card>
      <Card padding="md"><div className="mb-3 flex items-center justify-between"><h2 className="font-semibold text-ws-900">Pending actions</h2><Link to="/my-tasks" className="text-xs text-brand-600">My tasks</Link></div>{pending.slice(0, 8).map((item) => <Link key={item.notification_id} to={`/my-tasks?task=${encodeURIComponent(item.notification_id)}`} className="flex justify-between gap-3 border-b border-ws-100 py-3 text-sm hover:bg-ws-50"><span className="min-w-0 truncate">{item.content.redacted ? <Redacted /> : item.content.message ?? `Decision ${item.decision_id}`}</span><StatusBadge size="sm" tone={item.status === 'Blocked' ? 'danger' : 'warning'}>{item.status}</StatusBadge></Link>)}{pending.length === 0 && <p className="text-sm text-ws-500">No pending or blocked actions.</p>}</Card>
    </section>

    <Card padding="md"><div className="mb-3 flex items-center justify-between"><h2 className="font-semibold text-ws-900">Activity feed</h2><Link to="/audit-history" className="text-xs text-brand-600">Open audit history</Link></div>{audit.slice(0, 10).map((event, index) => <div key={`${event.seq ?? index}:${event.event}:${event.decision_id ?? ''}`} className="flex justify-between gap-4 border-b border-ws-100 py-2 text-sm"><span className="text-ws-700">{event.event} · {event.decision_id ?? 'Organization'}</span><span className="shrink-0 text-xs text-ws-500">{event.ts}</span></div>)}</Card>
  </div>
}

export default Overview
