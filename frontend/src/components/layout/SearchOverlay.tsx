import React, { useState, useEffect, useRef } from 'react'
import { Search, X, ArrowRight, FileText, Users, Network, CheckSquare } from 'lucide-react'
import { useNavigate } from 'react-router'
import { useLayout } from '@/context/layout'
import { demoSearchResults, type DemoSearchResult } from '@/data/demo'
import { cn } from '@/lib/cn'

const typeIcon: Record<DemoSearchResult['type'], React.FC<{ className?: string }>> = {
  decision: FileText,
  employee: Users,
  program:  Network,
  task:     CheckSquare,
}

const typeLabel: Record<DemoSearchResult['type'], string> = {
  decision: 'Decision',
  employee: 'Employee',
  program:  'Program',
  task:     'Task',
}

const typeColor: Record<DemoSearchResult['type'], string> = {
  decision: 'bg-brand-100 text-brand-700',
  employee: 'bg-violet-100 text-violet-700',
  program:  'bg-success-100 text-success-700',
  task:     'bg-warning-100 text-warning-700',
}

export const SearchOverlay: React.FC = () => {
  const { searchOpen, setSearchOpen } = useLayout()
  const [query, setQuery] = useState('')
  const [focused, setFocused] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()

  const results = query.length > 0
    ? demoSearchResults.filter(
        (r) =>
          r.title.toLowerCase().includes(query.toLowerCase()) ||
          r.subtitle.toLowerCase().includes(query.toLowerCase()),
      )
    : demoSearchResults.slice(0, 6)

  // Focus input when opened
  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => inputRef.current?.focus(), 50)
      setQuery('')
      setFocused(0)
    }
  }, [searchOpen])

  // Keyboard shortcut ⌘K
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setSearchOpen(!searchOpen)
      }
      if (e.key === 'Escape' && searchOpen) {
        setSearchOpen(false)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [searchOpen, setSearchOpen])

  // Arrow key navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setFocused((v) => Math.min(v + 1, results.length - 1)) }
    if (e.key === 'ArrowUp')   { e.preventDefault(); setFocused((v) => Math.max(v - 1, 0)) }
    if (e.key === 'Enter' && results[focused]) {
      navigate(results[focused].href)
      setSearchOpen(false)
    }
  }

  if (!searchOpen) return null

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 z-50"
        onClick={() => setSearchOpen(false)}
        aria-hidden="true"
      />

      {/* Dialog */}
      <div
        className="rp-fade-in fixed top-[15%] left-1/2 -translate-x-1/2 w-full max-w-xl z-50"
        role="dialog"
        aria-label="Global search"
        aria-modal="true"
      >
        <div
          className="bg-white rounded-2xl overflow-hidden"
          style={{ boxShadow: '0 25px 50px -12px rgb(0 0 0 / 0.25)' }}
        >
          {/* Search input */}
          <div className="flex items-center gap-3 px-4 border-b border-ws-200 h-14">
            <Search size={18} className="text-ws-400 shrink-0" />
            <input
              ref={inputRef}
              type="text"
              placeholder="Search decisions, employees, programs…"
              value={query}
              onChange={(e) => { setQuery(e.target.value); setFocused(0) }}
              onKeyDown={handleKeyDown}
              className="flex-1 text-[15px] text-ws-800 placeholder:text-ws-400 bg-transparent border-none outline-none"
              aria-label="Search"
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                className="p-1 text-ws-400 hover:text-ws-600 rounded transition-colors"
                aria-label="Clear search"
              >
                <X size={15} />
              </button>
            )}
            <kbd className="hidden sm:flex items-center px-2 py-1 bg-ws-100 text-ws-500 text-[11px] rounded border border-ws-200 font-mono">
              ESC
            </kbd>
          </div>

          {/* Results */}
          <div className="max-h-80 overflow-y-auto py-2">
            {results.length === 0 ? (
              <div className="px-4 py-8 text-center text-ws-400">
                <Search size={24} className="mx-auto mb-2 text-ws-300" />
                <p className="text-[14px]">No results for <strong>"{query}"</strong></p>
              </div>
            ) : (
              <>
                {!query && (
                  <div className="px-4 pb-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-ws-400">
                      Suggested
                    </span>
                  </div>
                )}
                {results.map((result, idx) => {
                  const Icon = typeIcon[result.type]
                  return (
                    <button
                      key={result.id}
                      className={cn(
                        'w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors duration-100',
                        idx === focused ? 'bg-brand-50' : 'hover:bg-ws-50',
                      )}
                      onClick={() => { navigate(result.href); setSearchOpen(false) }}
                      onMouseEnter={() => setFocused(idx)}
                    >
                      <div className="w-8 h-8 bg-ws-100 rounded-lg flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4 text-ws-500" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[13.5px] font-medium text-ws-800 truncate">{result.title}</p>
                        <p className="text-[12px] text-ws-400 truncate">{result.subtitle}</p>
                      </div>
                      <span className={cn('text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0', typeColor[result.type])}>
                        {typeLabel[result.type]}
                      </span>
                      {idx === focused && <ArrowRight size={14} className="text-ws-400 shrink-0" />}
                    </button>
                  )
                })}
              </>
            )}
          </div>

          {/* Footer hint */}
          <div className="px-4 py-2.5 border-t border-ws-100 flex items-center gap-4 text-[11px] text-ws-400">
            <span className="flex items-center gap-1.5"><kbd className="font-mono bg-ws-100 px-1.5 py-0.5 rounded border border-ws-200">↑</kbd><kbd className="font-mono bg-ws-100 px-1.5 py-0.5 rounded border border-ws-200">↓</kbd> Navigate</span>
            <span className="flex items-center gap-1.5"><kbd className="font-mono bg-ws-100 px-1.5 py-0.5 rounded border border-ws-200">↵</kbd> Open</span>
            <span className="flex items-center gap-1.5"><kbd className="font-mono bg-ws-100 px-1.5 py-0.5 rounded border border-ws-200">ESC</kbd> Close</span>
          </div>
        </div>
      </div>
    </>
  )
}
