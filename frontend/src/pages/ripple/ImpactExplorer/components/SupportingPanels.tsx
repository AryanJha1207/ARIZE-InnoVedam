import React from 'react'
import { Card } from '@/components/ui/Card'
import { Tabs } from '@/components/ui/Tabs'
import { Badge, type BadgeVariant } from '@/components/ui/Badge'
import type { DecisionImpactScenario, ImpactNodeData, ImpactSeverity } from '../data'

const sevVariant: Record<ImpactSeverity, BadgeVariant> = {
  critical: 'danger',
  high:     'warning',
  medium:   'info',
  low:      'default',
}

interface SupportingPanelsProps {
  activeTab: string
  onTabChange: (tab: string) => void
  scenario: DecisionImpactScenario
  visibleNodes: ImpactNodeData[]
  onSelectNode: (id: string) => void
}

export const SupportingPanels: React.FC<SupportingPanelsProps> = ({
  activeTab,
  onTabChange,
  scenario,
  visibleNodes,
  onSelectNode,
}) => {
  const teams = visibleNodes.filter((n) => n.kind === 'team')
  const employees = visibleNodes.filter((n) => n.kind === 'employee')
  const workItems = visibleNodes.filter((n) => n.kind === 'work_item')

  const tabs = [
    { key: 'teams', label: 'Affected Teams', badge: teams.length },
    { key: 'employees', label: 'Affected Employees', badge: employees.length },
    { key: 'work_items', label: 'Affected Work Items', badge: workItems.length },
    { key: 'summary', label: 'Impact Summary' },
  ]

  return (
    <Card padding="none" className="mt-6 overflow-hidden">
      <div className="px-5 pt-2 bg-ws-50/40">
        <Tabs tabs={tabs} activeKey={activeTab} onChange={onTabChange} />
      </div>

      <div className="p-5">
        {activeTab === 'teams' && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-ws-100 text-left text-xs font-semibold text-ws-500">
                  <th className="py-2.5 pr-4">Team Name</th>
                  <th className="py-2.5 px-4">Team Lead</th>
                  <th className="py-2.5 px-4">Affected Work Items</th>
                  <th className="py-2.5 px-4">Employees Affected</th>
                  <th className="py-2.5 pl-4">Severity</th>
                </tr>
              </thead>
              <tbody>
                {teams.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-xs text-ws-400">
                      No teams match the current filters.
                    </td>
                  </tr>
                ) : (
                  teams.map((t) => (
                    <tr
                      key={t.id}
                      onClick={() => onSelectNode(t.id)}
                      className="border-b border-ws-50 hover:bg-ws-50 cursor-pointer transition-colors"
                    >
                      <td className="py-3 pr-4 font-semibold text-ws-900">{t.label}</td>
                      <td className="py-3 px-4 text-xs text-ws-600">{t.teamLead}</td>
                      <td className="py-3 px-4 text-xs font-semibold text-ws-800">
                        {t.impactedWorkItemsCount ?? 0}
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold text-ws-800">
                        {t.affectedEmployeesCount ?? 0}
                      </td>
                      <td className="py-3 pl-4">
                        <Badge variant={sevVariant[t.severity]} size="sm">
                          {t.severity}
                        </Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'employees' && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-ws-100 text-left text-xs font-semibold text-ws-500">
                  <th className="py-2.5 pr-4">Employee</th>
                  <th className="py-2.5 px-4">Role</th>
                  <th className="py-2.5 px-4">Team</th>
                  <th className="py-2.5 px-4">Impacted Responsibilities</th>
                  <th className="py-2.5 px-4">Required Action</th>
                  <th className="py-2.5 pl-4">Notification</th>
                </tr>
              </thead>
              <tbody>
                {employees.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-xs text-ws-400">
                      No employees match the current filters (or employee layer is collapsed).
                    </td>
                  </tr>
                ) : (
                  employees.map((e) => (
                    <tr
                      key={e.id}
                      onClick={() => onSelectNode(e.id)}
                      className="border-b border-ws-50 hover:bg-ws-50 cursor-pointer transition-colors"
                    >
                      <td className="py-3 pr-4 font-semibold text-ws-900 whitespace-nowrap">
                        {e.label}
                      </td>
                      <td className="py-3 px-4 text-xs text-ws-600 whitespace-nowrap">{e.role}</td>
                      <td className="py-3 px-4 text-xs text-ws-600 whitespace-nowrap">{e.team}</td>
                      <td className="py-3 px-4 text-xs text-ws-700">
                        {(e.affectedResponsibilities ?? []).join(', ')}
                      </td>
                      <td className="py-3 px-4 text-xs text-ws-700">
                        {(e.requiredActions ?? []).join(', ')}
                      </td>
                      <td className="py-3 pl-4">
                        <Badge
                          variant={
                            e.notificationStatus === 'Acknowledged'
                              ? 'success'
                              : e.notificationStatus === 'Pending'
                              ? 'warning'
                              : 'default'
                          }
                          size="sm"
                        >
                          {e.notificationStatus}
                        </Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'work_items' && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-ws-100 text-left text-xs font-semibold text-ws-500">
                  <th className="py-2.5 pr-4">Work Item</th>
                  <th className="py-2.5 px-4">Program</th>
                  <th className="py-2.5 px-4">Responsible Team</th>
                  <th className="py-2.5 px-4">Classification</th>
                  <th className="py-2.5 pl-4">Dependencies</th>
                </tr>
              </thead>
              <tbody>
                {workItems.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-xs text-ws-400">
                      No work items match the current filters.
                    </td>
                  </tr>
                ) : (
                  workItems.map((w) => (
                    <tr
                      key={w.id}
                      onClick={() => onSelectNode(w.id)}
                      className="border-b border-ws-50 hover:bg-ws-50 cursor-pointer transition-colors"
                    >
                      <td className="py-3 pr-4">
                        <div className="font-semibold text-ws-900">{w.label}</div>
                        <div className="text-xs text-ws-400">{w.description}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-ws-600 whitespace-nowrap">{w.program}</td>
                      <td className="py-3 px-4 text-xs font-medium text-ws-700 whitespace-nowrap">
                        {w.responsibleTeam}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <Badge
                            variant={w.impactType === 'direct' ? 'brand' : 'violet'}
                            size="sm"
                          >
                            {w.impactType}
                          </Badge>
                          <Badge variant={sevVariant[w.severity]} size="sm">
                            {w.severity}
                          </Badge>
                        </div>
                      </td>
                      <td className="py-3 pl-4 text-xs text-ws-600">
                        {(w.dependencies ?? []).join(', ') || 'None'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'summary' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <SummaryBlock
              title="Direct Consequences"
              items={scenario.summary.directConsequences}
              accent="border-l-brand-500"
            />
            <SummaryBlock
              title="Downstream Consequences"
              items={scenario.summary.downstreamConsequences}
              accent="border-l-violet-500"
            />
            <SummaryBlock
              title="Operational Risks"
              items={scenario.summary.operationalRisks}
              accent="border-l-warning-500"
            />
            <SummaryBlock
              title="Required Coordination"
              items={scenario.summary.requiredCoordination}
              accent="border-l-success-500"
            />
          </div>
        )}
      </div>
    </Card>
  )
}

const SummaryBlock: React.FC<{ title: string; items: string[]; accent: string }> = ({
  title,
  items,
  accent,
}) => (
  <div className={`rounded-xl border border-ws-200 border-l-4 ${accent} bg-ws-50/50 p-4`}>
    <h4 className="text-xs font-semibold text-ws-800 uppercase tracking-wider mb-2">{title}</h4>
    <ul className="space-y-1.5 text-xs text-ws-600 leading-relaxed list-disc pl-4">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  </div>
)
