import React from 'react'
import { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'

export interface EmptyStateProps {
  icon?: LucideIcon
  title: string
  body: string
  action?: React.ReactNode
  className?: string
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  body,
  action,
  className,
}) => {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center p-8 text-center rounded-[8px] border border-dashed border-border bg-surface/50',
        className
      )}
    >
      {Icon && (
        <div className="flex items-center justify-center w-10 h-10 rounded-[6px] bg-canvas border border-border text-ink-muted mb-3">
          <Icon className="w-5 h-5" strokeWidth={1.5} />
        </div>
      )}
      <h3 className="text-sm font-semibold text-ink tracking-tight">{title}</h3>
      <p className="mt-1 text-xs text-ink-muted max-w-sm leading-relaxed">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
