import React from 'react'
import { Calendar, AlertTriangle } from 'lucide-react'
import { Tooltip } from '@/components/ui'
import type { TaskRecord } from '../data'
import { STATUS_CONFIG, PRIORITY_CONFIG, getDueDateLabel, isOverdue } from '../utils'

interface Props {
  task: TaskRecord
  onClick: () => void
}

export const TaskCard: React.FC<Props> = ({ task, onClick }) => {
  const sc = STATUS_CONFIG[task.status]
  const pc = PRIORITY_CONFIG[task.priority]
  const { label: dueLabel, color: dueColor } = getDueDateLabel(task)
  const overdue = isOverdue(task)

  return (
    <button
      onClick={onClick}
      className={`w-full text-left bg-white rounded-xl border border-l-4 ${pc.borderClass} border-ws-100 p-4 shadow-sm hover:shadow-md transition-all hover:-translate-y-0.5 group`}
    >
      {/* Header row */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <span className="text-[11px] font-mono text-ws-400">{task.id}</span>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${pc.badgeClass}`}>
            {task.priority === 'critical' && <AlertTriangle className="w-3 h-3" />}
            {pc.label}
          </span>
        </div>
      </div>

      {/* Title */}
      <p className="text-sm font-semibold text-ws-900 leading-snug mb-2 group-hover:text-brand-700 transition-colors line-clamp-2">
        {task.title}
      </p>

      {/* Linked decision */}
      <p className="text-xs text-ws-500 truncate mb-3">
        <span className="font-medium text-ws-400">Decision:</span> {task.linkedDecisionId}
      </p>

      {/* Footer */}
      <div className="flex items-center justify-between">
        <span className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full ${sc.badgeClass}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${sc.dotClass}`} />
          {sc.label}
        </span>
        <Tooltip content={task.dueDate}>
          <span className={`flex items-center gap-1 text-[11px] font-medium ${dueColor}`}>
            {overdue && <AlertTriangle className="w-3 h-3" />}
            <Calendar className="w-3 h-3" />
            {dueLabel}
          </span>
        </Tooltip>
      </div>
    </button>
  )
}
