import React, { useState, useRef, useEffect, useMemo } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { Check, ChevronDown, Search } from 'lucide-react'
import { ClearanceBadge } from '@/components/common/ClearanceBadge'
import { useCurrentUser } from '@/state/user'
import { useToast } from '@/components/common/Toast'
import { cn } from '@/lib/cn'
import type { Employee } from '@/types'

export const ViewAsSwitcher: React.FC = () => {
  const { user, employees, setUserId } = useCurrentUser()
  const { toast } = useToast()
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Filter employees by query
  const filteredEmployees = useMemo(() => {
    if (!search.trim()) return employees
    const q = search.toLowerCase()
    return employees.filter(
      (e) =>
        e.employee_id.toLowerCase().includes(q) ||
        e.team.toLowerCase().includes(q) ||
        e.role.toLowerCase().includes(q) ||
        e.clearance.toLowerCase().includes(q)
    )
  }, [employees, search])

  // Group by team
  const grouped = useMemo(() => {
    const map = new Map<string, Employee[]>()
    for (const emp of filteredEmployees) {
      const list = map.get(emp.team) || []
      list.push(emp)
      map.set(emp.team, list)
    }
    return Array.from(map.entries())
  }, [filteredEmployees])

  // Flat list for keyboard arrow navigation
  const flatFiltered = useMemo(() => {
    const list: Employee[] = []
    for (const [, emps] of grouped) {
      list.push(...emps)
    }
    return list
  }, [grouped])

  // Reset selected index on query change
  useEffect(() => {
    setSelectedIndex(0)
  }, [search])

  // Close on outside click
  useEffect(() => {
    if (!open) return
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  // Focus input on open
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 50)
    } else {
      setSearch('')
    }
  }, [open])

  const selectEmployee = (emp: Employee) => {
    setUserId(emp.employee_id)
    setOpen(false)
    toast({
      type: 'info',
      title: 'Active Viewer Switched',
      message: `Viewing as ${emp.employee_id} · ${emp.role} · ${emp.clearance}`,
      duration: 3000,
    })
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setOpen(false)
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelectedIndex((prev) => (prev + 1) % (flatFiltered.length || 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelectedIndex((prev) => (prev - 1 + flatFiltered.length) % (flatFiltered.length || 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (flatFiltered[selectedIndex]) {
        selectEmployee(flatFiltered[selectedIndex])
      }
    }
  }

  // Fallback initial
  const initials = user ? user.employee_id : '??'

  return (
    <div ref={containerRef} className="relative inline-block text-left">
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-[6px] border border-border bg-surface hover:bg-canvas transition-colors duration-120 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer group"
      >
        {/* Avatar Initials Tile */}
        <div className="w-6 h-6 rounded-[4px] bg-[#EEF2FF] border border-[#C7D2FE] text-accent font-mono text-[11px] font-semibold flex items-center justify-center shrink-0">
          {initials}
        </div>

        {/* User Info (animated crossfade) */}
        <AnimatePresence mode="wait">
          <motion.div
            key={user?.employee_id || 'none'}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="flex items-center gap-2 text-left"
          >
            <span className="font-mono text-xs font-semibold text-ink num">{user?.employee_id}</span>
            <span className="text-xs text-ink-muted hidden sm:inline">· {user?.role}</span>
            <span className="text-xs text-ink-faint hidden md:inline">({user?.team})</span>
            {user && <ClearanceBadge clearance={user.clearance} className="scale-90" />}
          </motion.div>
        </AnimatePresence>

        <ChevronDown className="w-3.5 h-3.5 text-ink-muted group-hover:text-ink transition-transform duration-120 ml-1" />
      </button>

      {/* Popover / Command List */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 4 }}
            transition={{ duration: 0.12 }}
            className="absolute right-0 mt-1.5 w-80 bg-surface border border-border rounded-[8px] shadow-popover z-50 overflow-hidden flex flex-col"
            role="dialog"
            aria-label="View as employee selector"
          >
            {/* Search Box */}
            <div className="flex items-center px-3 py-2 border-b border-border bg-canvas/40">
              <Search className="w-3.5 h-3.5 text-ink-muted mr-2 shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Search by ID, role, team, or clearance..."
                className="w-full text-xs bg-transparent text-ink placeholder:text-ink-faint focus:outline-none"
              />
            </div>

            {/* List with Groups */}
            <div
              className="max-h-72 overflow-y-auto p-1 divide-y divide-border/40"
              role="listbox"
              tabIndex={-1}
            >
              {grouped.length === 0 ? (
                <div className="p-4 text-center text-xs text-ink-muted">No employees found matching "{search}"</div>
              ) : (
                grouped.map(([team, emps]) => (
                  <div key={team} className="py-1">
                    <div className="px-2.5 py-1 text-[10px] font-semibold tracking-wider text-ink-muted uppercase">
                      {team}
                    </div>
                    {emps.map((emp) => {
                      const flatIndex = flatFiltered.findIndex((e) => e.employee_id === emp.employee_id)
                      const isHighlighted = flatIndex === selectedIndex
                      const isSelected = user?.employee_id === emp.employee_id

                      return (
                        <div
                          key={emp.employee_id}
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => selectEmployee(emp)}
                          onMouseEnter={() => setSelectedIndex(flatIndex)}
                          className={cn(
                            'flex items-center justify-between px-2.5 py-1.5 rounded-[4px] cursor-pointer text-xs transition-colors duration-80',
                            isHighlighted ? 'bg-canvas text-ink' : 'text-ink-muted hover:text-ink',
                            isSelected && 'font-medium'
                          )}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono text-ink text-[11px] font-semibold w-9 shrink-0 num">
                              {emp.employee_id}
                            </span>
                            <span className="truncate text-ink">{emp.role}</span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 ml-2">
                            <ClearanceBadge clearance={emp.clearance} className="scale-75 origin-right" />
                            {isSelected && <Check className="w-3.5 h-3.5 text-accent shrink-0" />}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ))
              )}
            </div>

            {/* Footer with hint */}
            <div className="px-3 py-1.5 border-t border-border bg-canvas/30 text-[10px] text-ink-muted flex items-center justify-between">
              <span>Use ↑ ↓ to navigate, Enter to switch</span>
              <span className="font-mono">{flatFiltered.length} staff</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
