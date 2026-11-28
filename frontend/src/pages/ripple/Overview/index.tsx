import React, { useState, useCallback } from 'react'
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
  demoStatusDistribution,
  demoTeamImpact,
  demoOrgImpact,
  demoRecentDecisions,
  demoPendingActions,
  demoActivityFeed,
  type DateRangeKey,
} from './data'
import { useRippleToast } from '@/context/toast'

const SectionLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="text-xs font-semibold text-ws-400 uppercase tracking-widest mb-3">
    {children}
  </div>
)

const Overview: React.FC = () => {
  const toast = useRippleToast()
  const [dateRange, setDateRange] = useState<DateRangeKey>('30d')
  const [refreshing, setRefreshing] = useState(false)

  const handleRefresh = useCallback(() => {
    setRefreshing(true)
    setTimeout(() => {
      setRefreshing(false)
      toast.success('Dashboard refreshed', 'All metrics updated with latest demonstration data.')
    }, 1200)
  }, [toast])

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-6">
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
      <MetricCards metrics={demoMetrics} />

      {/* ── Charts ─────────────────────────────────────── */}
      <div className="mb-7">
        <SectionLabel>Decision Analytics</SectionLabel>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ActivityChart data={demoActivityData} />
          <StatusDonut   data={demoStatusDistribution} />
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
        <RecentDecisions data={demoRecentDecisions} />
      </div>

      {/* ── Bottom two-col ────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <SectionLabel>Pending Actions</SectionLabel>
          <PendingActions data={demoPendingActions} />
        </div>
        <div>
          <SectionLabel>Recent Activity</SectionLabel>
          <ActivityFeed data={demoActivityFeed} />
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
