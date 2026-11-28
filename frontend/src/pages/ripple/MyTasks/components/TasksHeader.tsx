import React from 'react'
import { Download, Plus } from 'lucide-react'
import { Button } from '@/components/ui'
import type { TaskRecord } from '../data'
import { exportTasksCSV } from '../utils'

interface Props {
  onCreateTask?: () => void
  tasks: TaskRecord[]
}

export const TasksHeader: React.FC<Props> = ({ onCreateTask, tasks }) => (
  <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
    <div>
      <h1 className="text-2xl font-semibold text-ws-900">My Tasks</h1>
      <p className="mt-0.5 text-sm text-ws-500">
        Your personal workspace for all tasks assigned as a result of business decisions.
      </p>
    </div>
    <div className="flex items-center gap-2 mt-3 sm:mt-0">
      <Button
        variant="secondary"
        size="sm"
        leadingIcon={<Download className="w-3.5 h-3.5" />}
        onClick={() => exportTasksCSV(tasks)}
      >
        Export
      </Button>
      {onCreateTask && (
        <Button
          variant="primary"
          size="sm"
          leadingIcon={<Plus className="w-3.5 h-3.5" />}
          onClick={onCreateTask}
        >
          New Task
        </Button>
      )}
    </div>
  </div>
)
