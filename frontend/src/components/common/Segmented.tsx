import React from 'react'
import { motion } from 'motion/react'
import { cn } from '@/lib/cn'

export interface SegmentedOption<T extends string = string> {
  value: T
  label: React.ReactNode
  icon?: React.ReactNode
  disabled?: boolean
}

export interface SegmentedProps<T extends string = string> {
  options: SegmentedOption<T>[]
  value: T
  onChange: (val: T) => void
  name?: string
  className?: string
  size?: 'sm' | 'md'
}

export function Segmented<T extends string = string>({
  options,
  value,
  onChange,
  name = 'segmented-control',
  className,
  size = 'md',
}: SegmentedProps<T>) {
  return (
    <div
      role="group"
      className={cn(
        'inline-flex items-center p-1 bg-canvas border border-border rounded-[8px] relative select-none',
        size === 'sm' ? 'h-7' : 'h-8',
        className
      )}
    >
      {options.map((opt) => {
        const isSelected = opt.value === value
        return (
          <button
            key={opt.value}
            type="button"
            disabled={opt.disabled}
            onClick={() => onChange(opt.value)}
            className={cn(
              'relative z-10 flex items-center justify-center font-medium transition-colors duration-120 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-[6px] disabled:opacity-40 disabled:pointer-events-none cursor-pointer',
              size === 'sm' ? 'px-2.5 text-xs h-5 gap-1.5' : 'px-3 text-xs h-6 gap-2',
              isSelected ? 'text-ink' : 'text-ink-muted hover:text-ink'
            )}
          >
            {isSelected && (
              <motion.div
                layoutId={`pill-${name}`}
                className="absolute inset-0 bg-surface rounded-[6px] shadow-sm border border-border"
                style={{ zIndex: -1 }}
                transition={{ type: 'spring', stiffness: 420, damping: 38 }}
              />
            )}
            {opt.icon && <span className="shrink-0">{opt.icon}</span>}
            <span>{opt.label}</span>
          </button>
        )
      })}
    </div>
  )
}

export interface TabItem<T extends string = string> {
  id: T
  label: React.ReactNode
  badge?: React.ReactNode
}

export interface TabsProps<T extends string = string> {
  tabs: TabItem<T>[]
  activeTab: T
  onChange: (id: T) => void
  name?: string
  className?: string
}

export function Tabs<T extends string = string>({
  tabs,
  activeTab,
  onChange,
  name = 'tab-group',
  className,
}: TabsProps<T>) {
  return (
    <div className={cn('flex items-center border-b border-border space-x-6', className)} role="tablist">
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab
        return (
          <button
            key={tab.id}
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={cn(
              'relative pb-2.5 text-sm font-medium transition-colors duration-120 flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer',
              isActive ? 'text-ink font-semibold' : 'text-ink-muted hover:text-ink'
            )}
          >
            <span>{tab.label}</span>
            {tab.badge && <span className="shrink-0">{tab.badge}</span>}
            {isActive && (
              <motion.div
                layoutId={`tab-line-${name}`}
                className="absolute bottom-0 left-0 right-0 h-[2px] bg-accent"
                transition={{ type: 'spring', stiffness: 420, damping: 38 }}
              />
            )}
          </button>
        )
      })}
    </div>
  )
}
