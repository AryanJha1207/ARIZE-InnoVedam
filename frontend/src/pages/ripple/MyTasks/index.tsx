/**
 * RIPPLE My Tasks — Personal Task Workspace
 * ------------------------------------------
 * Full Kanban + List view for tasks assigned from business decisions.
 * Frontend-only with demonstration data. Not connected to any backend.
 */

import React, { useState, useMemo, useEffect } from 'react'
import { useSearchParams } from 'react-router'
import { DEMO_TASKS, DEMO_PERSONAL_METRICS } from './data'
import type { TaskRecord, TaskStatus, TaskPriority, TaskCategory } from './data'
import { TasksHeader } from './components/TasksHeader'
import { TaskMetricCards } from './components/TaskMetricCards'
import { TaskFilters, type ViewMode } from './components/TaskFilters'
import { KanbanBoard } from './components/KanbanBoard'
import { TaskListView } from './components/TaskListView'
import { TaskDetailDrawer } from './components/TaskDetailDrawer'

const MyTasks: React.FC = () => {
  const [searchParams] = useSearchParams()

  // State
  const [tasks, setTasks] = useState<TaskRecord[]>(DEMO_TASKS)
  const [selectedTask, setSelectedTask] = useState<TaskRecord | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<TaskStatus | 'all'>('all')
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | 'all'>('all')
  const [categoryFilter, setCategoryFilter] = useState<TaskCategory | 'all'>('all')
  const [viewMode, setViewMode] = useState<ViewMode>('board')

  // Handle ?task=<id> deep-link from notification drawer
  useEffect(() => {
    const taskId = searchParams.get('task')
    if (taskId) {
      const found = tasks.find((t) => t.id === taskId)
      if (found) setSelectedTask(found)
    }
  }, [searchParams, tasks])

  // Computed metrics
  const metrics = useMemo(() => {
    const today = new Date().toDateString()
    const totalAssigned = tasks.length
    const completed = tasks.filter((t) => t.status === 'completed').length
    const inProgress = tasks.filter((t) => t.status === 'in_progress').length
    const overdue = tasks.filter(
      (t) => t.status !== 'completed' && new Date(t.dueDate) < new Date(today),
    ).length
    const completionRate = totalAssigned > 0 ? Math.round((completed / totalAssigned) * 100) : 0
    return {
      ...DEMO_PERSONAL_METRICS,
      totalAssigned,
      completed,
      inProgress,
      overdue,
      completionRate,
    }
  }, [tasks])

  // Filtered tasks
  const filteredTasks = useMemo(() => {
    let result = tasks
    if (search.trim()) {
      const q = search.toLowerCase()
      result = result.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.id.toLowerCase().includes(q) ||
          t.linkedDecisionId.toLowerCase().includes(q) ||
          t.assignedBy.toLowerCase().includes(q) ||
          t.tags.some((tag) => tag.toLowerCase().includes(q)),
      )
    }
    if (statusFilter !== 'all') result = result.filter((t) => t.status === statusFilter)
    if (priorityFilter !== 'all') result = result.filter((t) => t.priority === priorityFilter)
    if (categoryFilter !== 'all') result = result.filter((t) => t.category === categoryFilter)
    return result
  }, [tasks, search, statusFilter, priorityFilter, categoryFilter])

  const hasFilters =
    search.trim() !== '' ||
    statusFilter !== 'all' ||
    priorityFilter !== 'all' ||
    categoryFilter !== 'all'

  const clearFilters = () => {
    setSearch('')
    setStatusFilter('all')
    setPriorityFilter('all')
    setCategoryFilter('all')
  }

  const handleStatusChange = (id: string, status: TaskStatus) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              status,
              ...(status === 'completed'
                ? {
                    completedDate: new Date().toISOString().slice(0, 10),
                    actualHours: t.estimatedHours,
                  }
                : {}),
            }
          : t,
      ),
    )
    // Update selected task if open
    setSelectedTask((prev) => (prev?.id === id ? { ...prev, status } : prev))
  }

  const handleTaskClick = (task: TaskRecord) => {
    // Always use fresh task from state
    const fresh = tasks.find((t) => t.id === task.id) ?? task
    setSelectedTask(fresh)
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Demo notice */}
      <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs px-4 py-2 rounded-lg">
        <span className="font-semibold">Demonstration data</span> — Task records are synthetic examples aligned with RIPPLE demo decisions. Not connected to any backend or hackathon dataset.
      </div>

      <TasksHeader tasks={filteredTasks} />
      <TaskMetricCards metrics={metrics} />

      {/* Filters */}
      <TaskFilters
        search={search}
        onSearch={setSearch}
        statusFilter={statusFilter}
        onStatusFilter={setStatusFilter}
        priorityFilter={priorityFilter}
        onPriorityFilter={setPriorityFilter}
        categoryFilter={categoryFilter}
        onCategoryFilter={setCategoryFilter}
        viewMode={viewMode}
        onViewMode={setViewMode}
        onClear={clearFilters}
        hasFilters={hasFilters}
      />

      {/* Results summary */}
      {hasFilters && (
        <p className="text-sm text-ws-500">
          Showing <span className="font-semibold text-ws-800">{filteredTasks.length}</span> of{' '}
          {tasks.length} tasks
        </p>
      )}

      {/* Board or List */}
      {viewMode === 'board' ? (
        <KanbanBoard tasks={filteredTasks} onTaskClick={handleTaskClick} />
      ) : (
        <TaskListView tasks={filteredTasks} onTaskClick={handleTaskClick} />
      )}

      {/* Detail drawer */}
      <TaskDetailDrawer
        task={selectedTask}
        onClose={() => setSelectedTask(null)}
        onStatusChange={handleStatusChange}
      />
    </div>
  )
}

export default MyTasks
