/**
 * RIPPLE My Tasks — Utility Functions
 */
import type { TaskRecord, TaskStatus, TaskPriority } from './data'

export function isOverdue(task: TaskRecord): boolean {
  if (task.status === 'completed') return false
  return new Date(task.dueDate) < new Date(new Date().toDateString())
}

export function isDueToday(task: TaskRecord): boolean {
  if (task.status === 'completed') return false
  const due = new Date(task.dueDate)
  const today = new Date()
  return (
    due.getFullYear() === today.getFullYear() &&
    due.getMonth() === today.getMonth() &&
    due.getDate() === today.getDate()
  )
}

export function isDueSoon(task: TaskRecord, days = 3): boolean {
  if (task.status === 'completed') return false
  const due = new Date(task.dueDate)
  const future = new Date()
  future.setDate(future.getDate() + days)
  return due > new Date() && due <= future
}

export function getDueDateLabel(task: TaskRecord): { label: string; color: string } {
  if (task.status === 'completed') {
    return { label: `Completed ${formatDate(task.completedDate ?? '')}`, color: 'text-green-600' }
  }
  if (isOverdue(task)) return { label: `Overdue · ${formatDate(task.dueDate)}`, color: 'text-red-600' }
  if (isDueToday(task)) return { label: 'Due today', color: 'text-amber-600' }
  if (isDueSoon(task)) return { label: `Due ${formatDate(task.dueDate)}`, color: 'text-amber-500' }
  return { label: `Due ${formatDate(task.dueDate)}`, color: 'text-ws-500' }
}

export function formatDate(iso: string): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatDateTime(iso: string): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  if (days < 7) return `${days}d ago`
  return formatDate(iso)
}

export const STATUS_CONFIG: Record<TaskStatus, { label: string; badgeClass: string; dotClass: string }> = {
  todo:        { label: 'To Do',      badgeClass: 'bg-ws-100 text-ws-700',               dotClass: 'bg-ws-400'    },
  in_progress: { label: 'In Progress', badgeClass: 'bg-blue-50 text-blue-700',            dotClass: 'bg-blue-500'  },
  blocked:     { label: 'Blocked',    badgeClass: 'bg-red-50 text-red-700',               dotClass: 'bg-red-500'   },
  completed:   { label: 'Completed',  badgeClass: 'bg-green-50 text-green-700',           dotClass: 'bg-green-500' },
}

export const PRIORITY_CONFIG: Record<TaskPriority, { label: string; badgeClass: string; borderClass: string }> = {
  critical: { label: 'Critical', badgeClass: 'bg-red-100 text-red-800',    borderClass: 'border-l-red-500'    },
  high:     { label: 'High',     badgeClass: 'bg-orange-100 text-orange-800', borderClass: 'border-l-orange-500' },
  medium:   { label: 'Medium',   badgeClass: 'bg-amber-100 text-amber-800',  borderClass: 'border-l-amber-400'  },
  low:      { label: 'Low',      badgeClass: 'bg-ws-100 text-ws-700',       borderClass: 'border-l-ws-300'     },
}

export function exportTasksCSV(tasks: TaskRecord[]): void {
  const headers = ['ID', 'Title', 'Linked Decision', 'Category', 'Priority', 'Status', 'Due Date', 'Assigned By']
  const rows = tasks.map((t) => [
    t.id,
    `"${t.title}"`,
    t.linkedDecisionId,
    t.category,
    t.priority,
    t.status,
    t.dueDate,
    t.assignedBy,
  ])
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
  const blob = new Blob([csv], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `ripple-my-tasks-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}
