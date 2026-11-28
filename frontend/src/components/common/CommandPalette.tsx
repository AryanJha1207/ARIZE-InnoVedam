import React, { useEffect, useState } from 'react'
import { Command } from 'cmdk'
import { useNavigate } from 'react-router'
import {
  LayoutDashboard,
  GitPullRequest,
  Network,
  BellRing,
  ScrollText,
  Settings,
  User,
  Plus,
} from 'lucide-react'
import { useCurrentUser } from '@/state/user'
import { useDecisions } from '@/state/hooks'
import type { DecisionSummary } from '@/types'

interface CommandPaletteProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ open, onOpenChange }) => {
  const navigate = useNavigate()
  const { employees, setUserId } = useCurrentUser()
  const { data: decisions } = useDecisions()
  const [search, setSearch] = useState('')

  // Close on Escape handled by cmdk, but sync with state
  useEffect(() => {
    if (!open) {
      setSearch('')
    }
  }, [open])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-24 bg-ink/30 p-4">
      {/* Click outside backdrop */}
      <div className="fixed inset-0" onClick={() => onOpenChange(false)} />

      <div className="relative w-full max-w-xl bg-surface rounded-xl border border-hairline shadow-2xl overflow-hidden z-10 animate-in fade-in-0 zoom-in-95 duration-150">
        <Command
          label="Global Command Palette"
          shouldFilter={true}
          className="w-full flex flex-col focus:outline-none"
        >
          <div className="flex items-center px-3 border-b border-hairline">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Type a command, decision ID (e.g. B008), or employee..."
              className="w-full py-3 text-sm bg-transparent border-0 text-ink placeholder:text-ink-faint focus:outline-none"
              autoFocus
            />
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono text-ink-muted bg-canvas border border-hairline rounded">
              ESC
            </kbd>
          </div>

          <Command.List className="max-h-80 overflow-y-auto p-2 space-y-1 text-xs">
            <Command.Empty className="py-6 text-center text-xs text-ink-muted">
              No matching commands or resources found.
            </Command.Empty>

            {/* Quick Actions */}
            <Command.Group heading="Actions" className="text-[11px] font-medium text-ink-faint px-2 py-1">
              <Command.Item
                onSelect={() => {
                  navigate('/decisions?new=1')
                  onOpenChange(false)
                }}
                className="flex items-center gap-2 px-2 py-2 rounded-md cursor-pointer text-ink hover:bg-canvas aria-selected:bg-accent-subtle aria-selected:text-accent transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="font-medium">New Decision...</span>
                <span className="ml-auto font-mono text-[10px] text-ink-faint">N</span>
              </Command.Item>
            </Command.Group>

            {/* Navigation Pages */}
            <Command.Group heading="Navigation" className="text-[11px] font-medium text-ink-faint px-2 py-1">
              <Command.Item
                onSelect={() => {
                  navigate('/')
                  onOpenChange(false)
                }}
                className="flex items-center gap-2 px-2 py-2 rounded-md cursor-pointer text-ink hover:bg-canvas aria-selected:bg-accent-subtle aria-selected:text-accent transition-colors"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>Dashboard Overview</span>
              </Command.Item>
              <Command.Item
                onSelect={() => {
                  navigate('/decisions')
                  onOpenChange(false)
                }}
                className="flex items-center gap-2 px-2 py-2 rounded-md cursor-pointer text-ink hover:bg-canvas aria-selected:bg-accent-subtle aria-selected:text-accent transition-colors"
              >
                <GitPullRequest className="w-3.5 h-3.5" />
                <span>Decisions Workspace</span>
              </Command.Item>
              <Command.Item
                onSelect={() => {
                  navigate('/impact')
                  onOpenChange(false)
                }}
                className="flex items-center gap-2 px-2 py-2 rounded-md cursor-pointer text-ink hover:bg-canvas aria-selected:bg-accent-subtle aria-selected:text-accent transition-colors"
              >
                <Network className="w-3.5 h-3.5" />
                <span>Impact Graph Analysis</span>
              </Command.Item>
              <Command.Item
                onSelect={() => {
                  navigate('/actions')
                  onOpenChange(false)
                }}
                className="flex items-center gap-2 px-2 py-2 rounded-md cursor-pointer text-ink hover:bg-canvas aria-selected:bg-accent-subtle aria-selected:text-accent transition-colors"
              >
                <BellRing className="w-3.5 h-3.5" />
                <span>Actions & Dispatched Notifications</span>
              </Command.Item>
              <Command.Item
                onSelect={() => {
                  navigate('/audit')
                  onOpenChange(false)
                }}
                className="flex items-center gap-2 px-2 py-2 rounded-md cursor-pointer text-ink hover:bg-canvas aria-selected:bg-accent-subtle aria-selected:text-accent transition-colors"
              >
                <ScrollText className="w-3.5 h-3.5" />
                <span>Audit Trail & Historical Log</span>
              </Command.Item>
              <Command.Item
                onSelect={() => {
                  navigate('/admin')
                  onOpenChange(false)
                }}
                className="flex items-center gap-2 px-2 py-2 rounded-md cursor-pointer text-ink hover:bg-canvas aria-selected:bg-accent-subtle aria-selected:text-accent transition-colors"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Admin & Lifecycle Console</span>
              </Command.Item>
            </Command.Group>

            {/* Jump to Decisions */}
            {decisions && decisions.length > 0 && (
              <Command.Group heading="Recent Decisions" className="text-[11px] font-medium text-ink-faint px-2 py-1">
                {decisions.slice(0, 8).map((d: DecisionSummary) => (
                  <Command.Item
                    key={d.decision_id}
                    value={`${d.decision_id} ${d.program_id} ${d.decision_type} ${d.text}`}
                    onSelect={() => {
                      navigate(`/decisions/${d.decision_id}`)
                      onOpenChange(false)
                    }}
                    className="flex items-center gap-2 px-2 py-2 rounded-md cursor-pointer text-ink hover:bg-canvas aria-selected:bg-accent-subtle aria-selected:text-accent transition-colors"
                  >
                    <span className="font-mono font-semibold text-accent">{d.decision_id}</span>
                    <span className="text-ink-muted">·</span>
                    <span className="font-medium truncate max-w-xs">{d.decision_type}</span>
                    <span className="ml-auto font-mono text-[10px] text-ink-faint">{d.program_id}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {/* Switch User */}
            <Command.Group heading="Switch Viewer (View As)" className="text-[11px] font-medium text-ink-faint px-2 py-1">
              {employees.slice(0, 6).map((emp) => (
                <Command.Item
                  key={emp.employee_id}
                  value={`view as ${emp.employee_id} ${emp.role} ${emp.team}`}
                  onSelect={() => {
                    setUserId(emp.employee_id)
                    onOpenChange(false)
                  }}
                  className="flex items-center gap-2 px-2 py-2 rounded-md cursor-pointer text-ink hover:bg-canvas aria-selected:bg-accent-subtle aria-selected:text-accent transition-colors"
                >
                  <User className="w-3.5 h-3.5 text-ink-muted" />
                  <span className="font-mono font-medium">{emp.employee_id}</span>
                  <span className="text-ink-muted">({emp.role} · {emp.team})</span>
                  <span className="ml-auto text-[10px] uppercase font-mono text-ink-faint">
                    {emp.clearance}
                  </span>
                </Command.Item>
              ))}
            </Command.Group>
          </Command.List>

          <div className="flex items-center justify-between px-3 py-2 border-t border-hairline bg-canvas text-[11px] text-ink-faint">
            <div className="flex items-center gap-2">
              <span>Navigate with <kbd className="font-mono">↑</kbd><kbd className="font-mono">↓</kbd></span>
              <span>Select with <kbd className="font-mono">↵</kbd></span>
            </div>
            <span>Press <kbd className="font-mono">⌘K</kbd> to toggle</span>
          </div>
        </Command>
      </div>
    </div>
  )
}
