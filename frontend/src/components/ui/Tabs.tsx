import React from 'react'
import { cn } from '@/lib/cn'

interface Tab {
  key: string
  label: string
  badge?: number | string
  disabled?: boolean
}

interface TabsProps {
  tabs: Tab[]
  activeKey: string
  onChange: (key: string) => void
  className?: string
}

export const Tabs: React.FC<TabsProps> = ({ tabs, activeKey, onChange, className }) => (
  <div className={cn('flex items-center border-b border-ws-200 gap-0', className)}>
    {tabs.map((tab) => (
      <button
        key={tab.key}
        onClick={() => !tab.disabled && onChange(tab.key)}
        disabled={tab.disabled}
        className={cn(
          'relative flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors duration-150',
          'border-b-2 -mb-px focus:outline-none',
          activeKey === tab.key
            ? 'border-brand-600 text-brand-600'
            : 'border-transparent text-ws-500 hover:text-ws-800 hover:border-ws-300',
          tab.disabled && 'opacity-40 cursor-not-allowed'
        )}
      >
        {tab.label}
        {tab.badge !== undefined && (
          <span
            className={cn(
              'inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[11px] font-semibold rounded-full',
              activeKey === tab.key
                ? 'bg-brand-100 text-brand-700'
                : 'bg-ws-100 text-ws-500'
            )}
          >
            {tab.badge}
          </span>
        )}
      </button>
    ))}
  </div>
)
