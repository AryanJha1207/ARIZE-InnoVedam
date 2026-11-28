import React from 'react'
import type { TaskRecord, TaskStatus } from '../data'
import { COLUMN_LABELS } from '../data'
import { TaskCard } from './TaskCard'

interface Props {
  tasks: TaskRecord[]
  onTaskClick: (task: TaskRecord) => void
}

const COLUMNS: TaskStatus[] = ['todo', 'in_progress', 'blocked', 'completed']

const COLUMN_HEADER_STYLES: Record<TaskStatus, string> = {
  todo:        'bg-ws-100 text-ws-700',
  in_progress: 'bg-blue-50 text-blue-700',
  blocked:     'bg-red-50 text-red-700',
  completed:   'bg-green-50 text-green-700',
}

export const KanbanBoard: React.FC<Props> = ({ tasks, onTaskClick }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 items-start">
    {COLUMNS.map((status) => {
      const col = tasks.filter((t) => t.status === status)
      return (
        <div key={status} className="flex flex-col gap-3">
          {/* Column header */}
          <div className={`flex items-center justify-between px-3 py-2 rounded-lg ${COLUMN_HEADER_STYLES[status]}`}>
            <span className="text-xs font-semibold uppercase tracking-wide">{COLUMN_LABELS[status]}</span>
            <span className="text-xs font-bold bg-white/60 rounded-full px-2 py-0.5">{col.length}</span>
          </div>

          {/* Cards */}
          {col.length === 0 ? (
            <div className="border-2 border-dashed border-ws-100 rounded-xl py-10 text-center">
              <p className="text-xs text-ws-400">No tasks</p>
            </div>
          ) : (
            col.map((task) => (
              <TaskCard key={task.id} task={task} onClick={() => onTaskClick(task)} />
            ))
          )}
        </div>
      )
    })}
  </div>
)
