/**
 * RIPPLE My Tasks — Task Detail Drawer
 */
import React, { useState } from 'react'
import {
  X, ExternalLink, Calendar, User, Clock, Tag,
  Paperclip, CheckCircle2, AlertTriangle, FileText,
} from 'lucide-react'
import { Button } from '@/components/ui'
import { useNavigate } from 'react-router'
import type { TaskRecord, TaskStatus } from '../data'
import { STATUS_CONFIG, PRIORITY_CONFIG, getDueDateLabel, isOverdue, formatDate, relativeTime } from '../utils'

interface Props {
  task: TaskRecord | null
  onClose: () => void
  onStatusChange: (id: string, status: TaskStatus) => void
}

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div>
    <h4 className="text-xs font-semibold uppercase tracking-wide text-ws-500 mb-2">{title}</h4>
    {children}
  </div>
)

export const TaskDetailDrawer: React.FC<Props> = ({ task, onClose, onStatusChange }) => {
  const navigate = useNavigate()
  const [completionNote, setCompletionNote] = useState('')
  const [showCompleteForm, setShowCompleteForm] = useState(false)

  if (!task) return null

  const sc = STATUS_CONFIG[task.status]
  const pc = PRIORITY_CONFIG[task.priority]
  const { label: dueLabel, color: dueColor } = getDueDateLabel(task)
  const overdue = isOverdue(task)

  const handleMarkComplete = () => {
    onStatusChange(task.id, 'completed')
    setShowCompleteForm(false)
    setCompletionNote('')
  }

  const nextStatuses: { label: string; value: TaskStatus; variant: 'primary' | 'secondary' | 'ghost' | 'danger' }[] =
    task.status === 'todo'
      ? [{ label: 'Start', value: 'in_progress', variant: 'primary' }]
      : task.status === 'in_progress'
      ? [
          { label: 'Mark Blocked', value: 'blocked', variant: 'secondary' },
          { label: 'Mark Complete', value: 'completed', variant: 'primary' },
        ]
      : task.status === 'blocked'
      ? [{ label: 'Resume', value: 'in_progress', variant: 'primary' }]
      : []

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 bg-black/30 backdrop-blur-sm z-40"
        onClick={onClose}
      />

      {/* Drawer */}
      <div className="fixed right-0 top-0 h-full w-full max-w-xl bg-white shadow-2xl z-50 flex flex-col">
        {/* Header */}
        <div className={`border-l-4 ${pc.borderClass} px-6 pt-6 pb-4 border-b border-ws-100`}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-[11px] font-mono text-ws-400">{task.id}</span>
                <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${pc.badgeClass}`}>
                  {task.priority === 'critical' && <AlertTriangle className="w-3 h-3" />}
                  {pc.label}
                </span>
                <span className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-full ${sc.badgeClass}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${sc.dotClass}`} />
                  {sc.label}
                </span>
              </div>
              <h2 className="text-base font-semibold text-ws-900 leading-snug">{task.title}</h2>
            </div>
            <button onClick={onClose} className="mt-1 text-ws-400 hover:text-ws-700 transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Meta grid */}
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="bg-ws-50 rounded-lg p-3">
              <p className="text-xs text-ws-400 mb-1 flex items-center gap-1"><User className="w-3.5 h-3.5" /> Assigned by</p>
              <p className="font-semibold text-ws-900">{task.assignedBy}</p>
              <p className="text-xs text-ws-500">{task.assignedByRole}</p>
            </div>
            <div className="bg-ws-50 rounded-lg p-3">
              <p className="text-xs text-ws-400 mb-1 flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> Due Date</p>
              <p className={`font-semibold ${dueColor}`}>
                {overdue && <AlertTriangle className="inline w-3.5 h-3.5 mr-0.5" />}
                {dueLabel}
              </p>
              <p className="text-xs text-ws-500">Assigned {formatDate(task.assignedDate)}</p>
            </div>
            <div className="bg-ws-50 rounded-lg p-3">
              <p className="text-xs text-ws-400 mb-1 flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> Effort</p>
              <p className="font-semibold text-ws-900">{task.estimatedHours}h estimated</p>
              {task.actualHours != null && (
                <p className="text-xs text-ws-500">{task.actualHours}h logged</p>
              )}
            </div>
            <div className="bg-ws-50 rounded-lg p-3">
              <p className="text-xs text-ws-400 mb-1 flex items-center gap-1"><Tag className="w-3.5 h-3.5" /> Category</p>
              <p className="font-semibold text-ws-900">{task.category}</p>
            </div>
          </div>

          {/* Linked decision */}
          <Section title="Linked Decision">
            <div className="flex items-center justify-between bg-brand-50 border border-brand-100 rounded-lg px-4 py-3">
              <div>
                <p className="text-xs text-brand-500 font-medium">{task.linkedDecisionId}</p>
                <p className="text-sm font-semibold text-brand-800 mt-0.5">{task.linkedDecisionTitle}</p>
              </div>
              <button
                onClick={() => navigate(`/decisions?decision=${task.linkedDecisionId}`)}
                className="text-brand-600 hover:text-brand-800 transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
              </button>
            </div>
          </Section>

          {/* Description */}
          <Section title="Description">
            <p className="text-sm text-ws-700 leading-relaxed">{task.description}</p>
          </Section>

          {/* Instructions */}
          <Section title="Instructions">
            <div className="bg-ws-50 rounded-lg p-4">
              <pre className="text-xs text-ws-700 whitespace-pre-wrap font-sans leading-relaxed">{task.instructions}</pre>
            </div>
          </Section>

          {/* Tags */}
          {task.tags.length > 0 && (
            <Section title="Tags">
              <div className="flex flex-wrap gap-2">
                {task.tags.map((tag) => (
                  <span key={tag} className="text-xs bg-ws-100 text-ws-600 px-2.5 py-1 rounded-full font-medium">
                    #{tag}
                  </span>
                ))}
              </div>
            </Section>
          )}

          {/* Attachments */}
          {task.attachments.length > 0 && (
            <Section title={`Attachments (${task.attachments.length})`}>
              <div className="space-y-2">
                {task.attachments.map((a) => (
                  <div key={a.name} className="flex items-center gap-3 bg-ws-50 border border-ws-100 rounded-lg px-3 py-2.5">
                    <Paperclip className="w-4 h-4 text-ws-400 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-ws-800 truncate">{a.name}</p>
                      <p className="text-xs text-ws-400">{a.type} · {a.size}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* Comments */}
          <Section title={`Comments (${task.comments.length})`}>
            {task.comments.length === 0 ? (
              <p className="text-sm text-ws-400 italic">No comments yet.</p>
            ) : (
              <div className="space-y-3">
                {task.comments.map((c) => (
                  <div key={c.id} className="border border-ws-100 rounded-lg p-3">
                    <div className="flex items-center justify-between mb-1">
                      <div>
                        <span className="text-xs font-semibold text-ws-800">{c.author}</span>
                        <span className="text-xs text-ws-400 ml-1">· {c.authorRole}</span>
                      </div>
                      <span className="text-[11px] text-ws-400">{relativeTime(c.timestamp)}</span>
                    </div>
                    <p className="text-sm text-ws-700 leading-relaxed">{c.content}</p>
                  </div>
                ))}
              </div>
            )}
          </Section>

          {/* Completed info */}
          {task.status === 'completed' && task.completedDate && (
            <Section title="Completion">
              <div className="flex items-start gap-3 bg-green-50 border border-green-100 rounded-lg p-3">
                <CheckCircle2 className="w-4 h-4 text-green-600 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-green-800">Completed on {formatDate(task.completedDate)}</p>
                  {task.completedNote && (
                    <p className="text-xs text-green-700 mt-0.5">{task.completedNote}</p>
                  )}
                </div>
              </div>
            </Section>
          )}

          {/* Completion note input */}
          {showCompleteForm && (
            <Section title="Completion Note (optional)">
              <textarea
                value={completionNote}
                onChange={(e) => setCompletionNote(e.target.value)}
                placeholder="Describe what was done, any outcomes or handoffs…"
                rows={3}
                className="w-full border border-ws-200 rounded-lg p-3 text-sm text-ws-700 focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none"
              />
              <div className="flex gap-2 mt-2">
                <Button size="sm" variant="primary" onClick={handleMarkComplete}>
                  Confirm Completion
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setShowCompleteForm(false)}>
                  Cancel
                </Button>
              </div>
            </Section>
          )}
        </div>

        {/* Footer actions */}
        {task.status !== 'completed' && (
          <div className="border-t border-ws-100 px-6 py-4 flex flex-wrap items-center gap-2 bg-ws-50">
            {nextStatuses.map((ns) => (
              <Button
                key={ns.value}
                size="sm"
                variant={ns.variant}
                onClick={() => {
                  if (ns.value === 'completed') {
                    setShowCompleteForm(true)
                  } else {
                    onStatusChange(task.id, ns.value)
                  }
                }}
              >
                {ns.label}
              </Button>
            ))}
            <Button
              size="sm"
              variant="ghost"
              leadingIcon={<FileText className="w-3.5 h-3.5" />}
              onClick={() => navigate(`/decisions?decision=${task.linkedDecisionId}`)}
            >
              View Decision
            </Button>
          </div>
        )}
      </div>
    </>
  )
}
