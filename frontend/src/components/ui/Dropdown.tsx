import React, { useState, useRef, useEffect } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/cn'

interface DropdownItem {
  key: string
  label: string
  icon?: React.ReactNode
  description?: string
  danger?: boolean
  dividerBefore?: boolean
  disabled?: boolean
  onClick?: () => void
}

interface DropdownProps {
  trigger: React.ReactNode
  items: DropdownItem[]
  align?: 'left' | 'right'
  className?: string
}

export const Dropdown: React.FC<DropdownProps> = ({
  trigger,
  items,
  align = 'left',
  className,
}) => {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  return (
    <div ref={ref} className={cn('relative inline-flex', className)}>
      <div onClick={() => setOpen((v) => !v)}>{trigger}</div>
      {open && (
        <div
          className={cn(
            'absolute top-full mt-1.5 z-50 min-w-[180px] bg-white rounded-xl border border-ws-200 shadow-lg py-1 rp-fade-in',
            align === 'right' ? 'right-0' : 'left-0'
          )}
          role="menu"
        >
          {items.map((item) => (
            <React.Fragment key={item.key}>
              {item.dividerBefore && <div className="h-px bg-ws-100 my-1" />}
              <button
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  if (!item.disabled) {
                    item.onClick?.()
                    setOpen(false)
                  }
                }}
                className={cn(
                  'w-full flex items-start gap-2.5 px-3 py-2 text-left text-sm transition-colors',
                  'disabled:opacity-40 disabled:cursor-not-allowed',
                  item.danger
                    ? 'text-danger-600 hover:bg-danger-50'
                    : 'text-ws-700 hover:bg-ws-50 hover:text-ws-900'
                )}
              >
                {item.icon && (
                  <span className="mt-0.5 shrink-0 text-ws-400">{item.icon}</span>
                )}
                <div>
                  <div className="font-medium leading-5">{item.label}</div>
                  {item.description && (
                    <div className="text-xs text-ws-400 leading-4 mt-0.5">{item.description}</div>
                  )}
                </div>
              </button>
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  )
}

/** Simple select-style dropdown with a label */
interface SelectDropdownProps {
  label?: string
  value: string
  options: { value: string; label: string }[]
  onChange: (v: string) => void
  className?: string
}

export const SelectDropdown: React.FC<SelectDropdownProps> = ({
  label,
  value,
  options,
  onChange,
  className,
}) => {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const selected = options.find((o) => o.value === value)

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  return (
    <div ref={ref} className={cn('relative', className)}>
      {label && <div className="text-xs font-medium text-ws-600 mb-1">{label}</div>}
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 h-8 px-3 rounded-lg border border-ws-200 bg-white text-sm text-ws-700 hover:border-ws-300 transition-colors"
      >
        {selected?.label ?? 'Select…'}
        <ChevronDown size={14} className={cn('text-ws-400 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="absolute top-full mt-1 z-50 w-full min-w-[150px] bg-white rounded-xl border border-ws-200 shadow-lg py-1 rp-fade-in">
          {options.map((opt) => (
            <button
              key={opt.value}
              onClick={() => { onChange(opt.value); setOpen(false) }}
              className={cn(
                'w-full text-left px-3 py-1.5 text-sm transition-colors',
                opt.value === value ? 'text-brand-600 font-medium bg-brand-50' : 'text-ws-700 hover:bg-ws-50'
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
