import React from 'react'
import {
  FileCog,
  Briefcase,
  Users,
  User,
  Calendar,
  AlertCircle,
  CheckCircle2,
  MousePointerClick,
  X,
} from 'lucide-react'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import { Badge, type BadgeVariant } from '@/components/ui/Badge'
import type { ImpactNodeData, ImpactSeverity } from '../data'

const sevVariant: Record<ImpactSeverity, BadgeVariant> = {
  critical: 'danger',
  high:     'warning',
  medium:   'info',
  low:      'default',
}

interface NodeDetailsPanelProps {
  node: ImpactNodeData | null
  quickNodes: ImpactNodeData[]
  onSelectNode: (id: string | null) => void
}

export const NodeDetailsPanel: React.FC<NodeDetailsPanelProps> = ({
  node,
  quickNodes,
  onSelectNode,
}) => {
  if (!node) {
    return (
      <Card padding="md" className="h-full flex flex-col justify-between">
        <div>
          <CardHeader>
            <CardTitle>Node Details</CardTitle>
          </CardHeader>
          <div className="flex flex-col items-center text-center py-8 px-3">
            <div className="w-11 h-11 rounded-2xl bg-brand-50 flex items-center justify-center mb-3">
              <MousePointerClick size={20} className="text-brand-600" />
            </div>
            <p className="text-sm font-semibold text-ws-800">Select a node on the graph</p>
            <p className="text-xs text-ws-500 mt-1 leading-relaxed">
              Click any Decision, Work Item, Team, or Employee node to inspect its downstream impact details and highlight connected paths.
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-ws-100">
          <div className="text-[11px] font-semibold text-ws-400 uppercase tracking-wider mb-2">
            Quick Inspect
          </div>
          <div className="flex flex-wrap gap-1.5">
            {quickNodes.slice(0, 5).map((n) => (
              <button
                key={n.id}
                onClick={() => onSelectNode(n.id)}
                className="text-xs px-2.5 py-1 rounded-full bg-ws-100 hover:bg-brand-50 hover:text-brand-700 text-ws-700 font-medium transition-colors cursor-pointer truncate max-w-[190px]"
              >
                {n.label}
              </button>
            ))}
          </div>
        </div>
      </Card>
    )
  }

  return (
    <Card padding="md" className="h-full flex flex-col">
      <div className="flex items-start justify-between gap-2 pb-3 border-b border-ws-100">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
            {node.kind === 'decision' && <FileCog size={16} />}
            {node.kind === 'work_item' && <Briefcase size={16} />}
            {node.kind === 'team' && <Users size={16} />}
            {node.kind === 'employee' && <User size={16} />}
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-ws-400">
              {node.kind.replace('_', ' ')}
            </div>
            <h3 className="text-sm font-semibold text-ws-900 leading-snug truncate">
              {node.label}
            </h3>
          </div>
        </div>

        <button
          onClick={() => onSelectNode(null)}
          className="w-7 h-7 rounded-lg flex items-center justify-center text-ws-400 hover:text-ws-700 hover:bg-ws-100 shrink-0"
          aria-label="Clear selection"
        >
          <X size={14} />
        </button>
      </div>

      <div className="flex items-center gap-2 py-3 border-b border-ws-100">
        <Badge variant={sevVariant[node.severity]} size="sm">
          {node.severity.toUpperCase()} Impact
        </Badge>
        <Badge variant={node.impactType === 'direct' ? 'brand' : 'violet'} size="sm">
          {node.impactType === 'direct' ? 'Direct Impact' : 'Indirect Impact'}
        </Badge>
      </div>

      <div className="py-4 space-y-3.5 text-xs flex-1 overflow-y-auto">
        {node.kind === 'decision' && (
          <>
            <DetailRow label="Decision ID" value={node.decisionId} />
            <DetailRow label="Owner" value={node.owner} />
            <DetailRow label="Status" value={node.decisionStatus} />
            <DetailRow label="Priority" value={node.priority} />
            <DetailRow
              label="Effective Date"
              value={node.effectiveDate}
              icon={<Calendar size={12} className="text-ws-400" />}
            />
          </>
        )}

        {node.kind === 'work_item' && (
          <>
            <div>
              <div className="text-ws-400 font-semibold uppercase tracking-wider text-[10px] mb-1">
                Description
              </div>
              <p className="text-ws-700 leading-relaxed">{node.description}</p>
            </div>
            <DetailRow label="Program" value={node.program} />
            <DetailRow label="Responsible Team" value={node.responsibleTeam} />
            <div>
              <div className="text-ws-400 font-semibold uppercase tracking-wider text-[10px] mb-1.5">
                Dependencies
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(node.dependencies ?? []).map((dep) => (
                  <span
                    key={dep}
                    className="px-2 py-0.5 rounded-md bg-ws-100 text-ws-700 font-medium"
                  >
                    {dep}
                  </span>
                ))}
              </div>
            </div>
          </>
        )}

        {node.kind === 'team' && (
          <>
            <DetailRow label="Team Name" value={node.label} />
            <DetailRow label="Team Lead" value={node.teamLead} />
            <DetailRow
              label="Affected Employees"
              value={`${node.affectedEmployeesCount ?? 0} people`}
            />
            <DetailRow
              label="Impacted Work Items"
              value={`${node.impactedWorkItemsCount ?? 0} items`}
            />
          </>
        )}

        {node.kind === 'employee' && (
          <>
            <DetailRow label="Role" value={node.role} />
            <DetailRow label="Team" value={node.team} />
            <div>
              <div className="text-ws-400 font-semibold uppercase tracking-wider text-[10px] mb-1.5">
                Affected Responsibilities
              </div>
              <ul className="space-y-1 text-ws-700">
                {(node.affectedResponsibilities ?? []).map((r) => (
                  <li key={r} className="flex items-start gap-1.5">
                    <AlertCircle size={12} className="text-brand-500 shrink-0 mt-0.5" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <div className="text-ws-400 font-semibold uppercase tracking-wider text-[10px] mb-1.5">
                Required Actions
              </div>
              <ul className="space-y-1 text-ws-700">
                {(node.requiredActions ?? []).map((a) => (
                  <li key={a} className="flex items-start gap-1.5">
                    <CheckCircle2 size={12} className="text-success-600 shrink-0 mt-0.5" />
                    <span>{a}</span>
                  </li>
                ))}
              </ul>
            </div>
            <DetailRow label="Notification Status" value={node.notificationStatus} />
          </>
        )}
      </div>
    </Card>
  )
}

const DetailRow: React.FC<{
  label: string
  value?: string
  icon?: React.ReactNode
}> = ({ label, value, icon }) => (
  <div className="flex items-center justify-between gap-2 py-1 border-b border-ws-50">
    <span className="text-ws-400 font-medium">{label}</span>
    <span className="text-ws-800 font-semibold inline-flex items-center gap-1 text-right">
      {icon}
      {value || '—'}
    </span>
  </div>
)
