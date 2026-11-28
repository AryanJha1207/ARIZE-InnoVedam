import React from 'react'
import { Calendar, AlertTriangle } from 'lucide-react'
import type { TaskRecord } from '../data'
import { STATUS_CONFIG, PRIORITY_CONFIG, getDueDateLabel, isOverdue } from '../utils'

interface Props {
  tasks: TaskRecord[]
  onTaskClick: (task: TaskRecord) => void
}

export const TaskListView: React.FC<Props> = ({ tasks, onTaskClick }) => (
  <div className="bg-white rounded-xl border border-ws-100 overflow-hidden shadow-sm">
    {/* Table head */}
    <div className="hidden md:grid grid-cols-[2fr_1fr_1fr_1fr_1fr] gap-4 px-5 py-3 bg-ws-50 border-b border-ws-100 text-xs font-semibold text-ws-500 uppercase tracking-wide">
      <span>Task</span>
      <span>Decision</span>
      <span>Priority</span>
      <span>Status</span>
      <span>Due Date</span>
    </div>

    {tasks.length === 0 ? (
      <div className="py-16 text-center text-sm text-ws-400">No tasks match your filters.</div>
    ) : (
      tasks.map((task) => {
        const sc = STATUS_CONFIG[task.status]
        const pc = PRIORITY_CONFIG[task.priority]
        const { label: dueLabel, color: dueColor } = getDueDateLabel(task)
        const overdue = isOverdue(task)

        return (
          <button
            key={task.id}
            onClick={() => onTaskClick(task)}
            className={`w-full text-left border-l-4 ${pc.borderClass} border-b border-ws-50 last:border-b-0 hover:bg-ws-50 transition-colors`}
          >
            <div className="grid grid-cols-1 md:grid-cols-[2fr_1fr_1fr_1fr_1fr] gap-2 md:gap-4 px-5 py-4 items-start md:items-center">
              {/* Title */}
              <div>
                <p className="text-xs text-ws-400 font-mono mb-0.5">{task.id}</p>
                <p className="text-sm font-semibold text-ws-900 leading-snug line-clamp-2 md:line-clamp-1">
                  {task.title}
                </p>
                <p className="text-xs text-ws-400 mt-0.5">{task.category}</p>
              </div>

              {/* Decision */}
              <span className="text-xs text-ws-600 font-medium hidden md:block">{task.linkedDecisionId}</span>

              {/* Priority */}
              <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full w-fit ${pc.badgeClass}`}>
                {task.priority === 'critical' && <AlertTriangle className="w-3 h-3" />}
                {pc.label}
              </span>

              {/* Status */}
              <span className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-full w-fit ${sc.badgeClass}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${sc.dotClass}`} />
                {sc.label}
              </span>

              {/* Due */}
              <span className={`flex items-center gap-1 text-xs font-medium ${dueColor}`}>
                {overdue && <AlertTriangle className="w-3 h-3" />}
                <Calendar className="w-3 h-3" />
                {dueLabel}
              </span>
            </div>
          </button>
        )
      })
    )}
  </div>
)
