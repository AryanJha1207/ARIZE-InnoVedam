import React from 'react'
import { Handle, Position, type NodeProps } from '@xyflow/react'
import { FileCog, Briefcase, Users, User } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { ImpactNodeData, ImpactNodeKind, ImpactSeverity } from '../data'

export interface FlowNodeCustomData extends ImpactNodeData {
  isSelected?: boolean
  isConnected?: boolean
  isDimmed?: boolean
  isReversedScenario?: boolean
}

const kindConfig: Record<
  ImpactNodeKind,
  { label: string; Icon: React.FC<{ size?: number; className?: string }>; pill: string }
> = {
  decision:  { label: 'Decision',  Icon: FileCog,   pill: 'bg-navy-900 text-white' },
  work_item: { label: 'Work Item', Icon: Briefcase, pill: 'bg-brand-50 text-brand-700' },
  team:      { label: 'Team',      Icon: Users,     pill: 'bg-violet-50 text-violet-700' },
  employee:  { label: 'Employee',  Icon: User,      pill: 'bg-ws-100 text-ws-700' },
}

const severityDot: Record<ImpactSeverity, { dot: string; text: string; label: string }> = {
  critical: { dot: 'bg-danger-500',  text: 'text-danger-700',  label: 'Critical' },
  high:     { dot: 'bg-warning-500', text: 'text-warning-700', label: 'High' },
  medium:   { dot: 'bg-brand-500',   text: 'text-brand-700',   label: 'Medium' },
  low:      { dot: 'bg-ws-400',      text: 'text-ws-500',      label: 'Low' },
}

export const ImpactFlowNode: React.FC<NodeProps> = ({ data }) => {
  const nodeData = data as unknown as FlowNodeCustomData
  const kc = kindConfig[nodeData.kind]
  const sev = severityDot[nodeData.severity]
  const isDirect = nodeData.impactType === 'direct'

  return (
    <div
      className={cn(
        'w-[225px] rounded-xl bg-white px-3.5 py-2.5 shadow-sm transition-all duration-150 cursor-pointer',
        isDirect ? 'border-2 border-solid' : 'border-2 border-dashed',
        nodeData.isReversedScenario
          ? 'border-ws-300 bg-ws-50/70'
          : isDirect
          ? 'border-brand-300'
          : 'border-violet-300',
        nodeData.isSelected && 'ring-2 ring-brand-600 ring-offset-2 border-brand-600 shadow-lg',
        !nodeData.isSelected && nodeData.isConnected && 'border-brand-500 shadow-md',
        nodeData.isDimmed && 'opacity-35'
      )}
    >
      {nodeData.kind !== 'decision' && (
        <Handle
          type="target"
          position={Position.Left}
          className="!w-2.5 !h-2.5 !bg-brand-500 !border-2 !border-white"
        />
      )}

      {/* Top row: Kind + Severity */}
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span
          className={cn(
            'inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold',
            kc.pill
          )}
        >
          <kc.Icon size={10} />
          {kc.label}
        </span>

        <span className={cn('inline-flex items-center gap-1 text-[10px] font-semibold', sev.text)}>
          <span className={cn('w-1.5 h-1.5 rounded-full', sev.dot)} />
          {sev.label}
        </span>
      </div>

      {/* Label */}
      <div className="text-xs font-semibold text-ws-900 leading-snug line-clamp-2">
        {nodeData.label}
      </div>

      {/* Subtitle */}
      <div className="mt-1.5 flex items-center justify-between text-[10px] text-ws-400">
        <span className="truncate max-w-[130px]">
          {nodeData.kind === 'decision' && (nodeData.owner || '')}
          {nodeData.kind === 'work_item' && (nodeData.responsibleTeam || '')}
          {nodeData.kind === 'team' && `${nodeData.affectedEmployeesCount ?? 0} affected`}
          {nodeData.kind === 'employee' && (nodeData.role || '')}
        </span>
        <span
          className={cn(
            'font-medium px-1.5 py-0.5 rounded',
            isDirect ? 'bg-brand-50 text-brand-700' : 'bg-violet-50 text-violet-700'
          )}
        >
          {isDirect ? 'Direct' : 'Indirect'}
        </span>
      </div>

      {nodeData.kind !== 'employee' && (
        <Handle
          type="source"
          position={Position.Right}
          className="!w-2.5 !h-2.5 !bg-brand-500 !border-2 !border-white"
        />
      )}
    </div>
  )
}
