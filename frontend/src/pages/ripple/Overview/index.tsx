import React, { useState, useCallback, useMemo } from 'react'
import { DashboardHeader }   from './components/DashboardHeader'
import { MetricCards }       from './components/MetricCards'
import { ActivityChart, StatusDonut, ImpactByTeamChart } from './components/DecisionAnalytics'
import { OrgImpactTable }    from './components/OrgImpactTable'
import { RecentDecisions }   from './components/RecentDecisions'
import { PendingActions }    from './components/PendingActions'
import { ActivityFeed }      from './components/ActivityFeed'
import { QuickActions }      from './components/QuickActions'
import {
  demoMetrics,
  demoActivityData,
  demoTeamImpact,
  demoOrgImpact,
  demoPendingActions,
  type DateRangeKey,
  type DashboardMetrics,
  type RecentDecision,
  type ActivityItem,
} from './data'
import { useRippleToast } from '@/context/toast'
import { useRippleStore } from '@/context/rippleStore'

const SectionLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="text-xs font-semibold text-ws-400 uppercase tracking-widest mb-3">
    {children}
  </div>
)

const Overview: React.FC = () => {
  const toast = useRippleToast()
  const { decisions, notifications, tasks, auditEvents } = useRippleStore()
  const [dateRange, setDateRange] = useState<DateRangeKey>('30d')
  const [refreshing, setRefreshing] = useState(false)

  // Live metrics synchronized with unified RIPPLE store
  const liveMetrics: DashboardMetrics = useMemo(() => {
    const activeDecisionsCount = decisions.filter((d) => d.status === 'approved').length
    const reversedCount = decisions.filter((d) => d.status === 'reversed').length
    const pendingAckCount = notifications.filter((n) => n.acknowledgementStatus === 'pending').length
    const criticalTasksCount = tasks.filter(
      (t) => t.status !== 'completed' && (t.priority === 'critical' || t.status === 'blocked')
    ).length
    const totalStakeholders = decisions
      .filter((d) => d.status === 'approved')
      .reduce((sum, d) => sum + d.stakeholderCount, 0)
    const completedTasks = tasks.filter((t) => t.status === 'completed').length
    const healthScore = tasks.length > 0 ? Math.min(99, Math.max(60, Math.round(70 + (completedTasks / tasks.length) * 25))) : 84

    return {
      activeDecisions: { ...demoMetrics.activeDecisions, value: activeDecisionsCount },
      stakeholdersAffected: { ...demoMetrics.stakeholdersAffected, value: totalStakeholders },
      pendingAcknowledgements: { ...demoMetrics.pendingAcknowledgements, value: pendingAckCount },
      criticalUnresolved: { ...demoMetrics.criticalUnresolved, value: criticalTasksCount },
      reversedDecisions: { ...demoMetrics.reversedDecisions, value: reversedCount },
      decisionHealth: { ...demoMetrics.decisionHealth, value: `${healthScore}%`, score: healthScore },
    }
  }, [decisions, notifications, tasks])

  const liveStatusDistribution = useMemo(() => {
    const counts = {
      approved: decisions.filter((d) => d.status === 'approved').length,
      pending: decisions.filter((d) => d.status === 'pending_approval').length,
      draft: decisions.filter((d) => d.status === 'draft').length,
      reversed: decisions.filter((d) => d.status === 'reversed').length,
      rejected: decisions.filter((d) => d.status === 'rejected').length,
    }
    return [
      { name: 'Approved', value: counts.approved, color: '#0D5B52' },
      { name: 'Pending Approval', value: counts.pending, color: '#B7791F' },
      { name: 'Draft', value: counts.draft, color: '#78909C' },
      { name: 'Reversed', value: counts.reversed, color: '#C34F55' },
      { name: 'Rejected', value: counts.rejected, color: '#526477' },
    ].filter((s) => s.value > 0)
  }, [decisions])

  const liveRecentDecisions: RecentDecision[] = useMemo(() => {
    const statusMap: Record<string, RecentDecision['status']> = {
      approved: 'active',
      pending_approval: 'under_review',
      draft: 'draft',
      rejected: 'reversed',
      reversed: 'reversed',
    }
    return decisions.slice(0, 10).map((d) => ({
      id: d.id,
      title: d.title,
      owner: d.owner,
      ownerRole: d.ownerRole,
      date: d.createdDate,
      status: statusMap[d.status] ?? 'active',
      priority: d.priority,
      affectedTeams: d.affectedTeams,
      stakeholderCount: d.stakeholderCount,
    }))
  }, [decisions])

  const liveActivityFeed: ActivityItem[] = useMemo(() => {
    return auditEvents.slice(0, 8).map((ev) => ({
      id: ev.id,
      event: ev.eventType.includes('reversed')
        ? 'reversed'
        : ev.eventType.includes('approved')
        ? 'approved'
        : ev.eventType.includes('acknowledged')
        ? 'acknowledged'
        : ev.eventType.includes('created')
        ? 'created'
        : 'updated',
      actor: ev.actor,
      actorRole: ev.actorRole,
      description: ev.action.toLowerCase(),
      decisionId: ev.relatedEntity.type === 'decision' ? ev.relatedEntity.id : undefined,
      decisionTitle: ev.relatedEntity.type === 'decision' ? ev.relatedEntity.name : ev.title,
      timestamp: ev.timestamp,
    }))
  }, [auditEvents])

  const handleRefresh = useCallback(() => {
    setRefreshing(true)
    setTimeout(() => {
      setRefreshing(false)
      toast.success('Dashboard refreshed', 'All metrics updated with latest demonstration data.')
    }, 1200)
  }, [toast])

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6">
      {/* ── Header ─────────────────────────────────────── */}
      <DashboardHeader
        dateRange={dateRange}
        onDateRangeChange={setDateRange}
        onRefresh={handleRefresh}
        refreshing={refreshing}
      />

      {/* ── Quick Actions ───────────────────────────────── */}
      <div className="mb-7">
        <SectionLabel>Quick Actions</SectionLabel>
        <QuickActions />
      </div>

      {/* ── KPI Metrics ────────────────────────────────── */}
      <SectionLabel>Key Metrics</SectionLabel>
      <MetricCards metrics={liveMetrics} />

      {/* ── Charts ─────────────────────────────────────── */}
      <div className="mb-7">
        <SectionLabel>Decision Analytics</SectionLabel>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ActivityChart data={demoActivityData} />
          <StatusDonut   data={liveStatusDistribution} />
        </div>
        <div className="grid grid-cols-1 mt-4">
          <ImpactByTeamChart data={demoTeamImpact} />
        </div>
      </div>

      {/* ── Org Impact ─────────────────────────────────── */}
      <div className="mb-7">
        <SectionLabel>Organisational Impact</SectionLabel>
        <OrgImpactTable data={demoOrgImpact} />
      </div>

      {/* ── Recent Decisions ───────────────────────────── */}
      <div className="mb-7">
        <SectionLabel>Recent Decisions</SectionLabel>
        <RecentDecisions data={liveRecentDecisions} />
      </div>

      {/* ── Bottom two-col ────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <SectionLabel>Pending Actions</SectionLabel>
          <PendingActions data={demoPendingActions} />
        </div>
        <div>
          <SectionLabel>Recent Activity</SectionLabel>
          <ActivityFeed data={liveActivityFeed} />
        </div>
      </div>

      {/* Footer note */}
      <div className="mt-8 pb-4 text-center">
        <p className="text-xs text-ws-300">
          RIPPLE · Executive Overview · All data shown is synthetic demonstration data for UI development.
        </p>
      </div>
    </div>
  )
}

export default Overview
