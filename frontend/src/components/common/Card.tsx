import React from 'react'
import { cn } from '@/lib/cn'

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, interactive = false, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'bg-surface border border-border rounded-[8px] p-4 text-ink',
          interactive &&
            'cursor-pointer transition-all duration-120 hover:border-[#D1D1CE] hover:-translate-y-[1px] active:scale-[0.99] active:translate-y-0',
          className
        )}
        {...props}
      >
        {children}
      </div>
    )
  }
)
Card.displayName = 'Card'

export interface StatProps {
  label: string
  value: string | number
  subtext?: string
  trend?: string
  className?: string
}

export const Stat: React.FC<StatProps> = ({ label, value, subtext, trend, className }) => {
  return (
    <Card className={cn('p-4 flex flex-col justify-between', className)}>
      <div className="text-xs font-medium text-ink-muted">{label}</div>
      <div className="mt-2 text-2xl font-semibold tracking-tight text-ink num">{value}</div>
      {(subtext || trend) && (
        <div className="mt-1 flex items-center justify-between text-xs text-ink-faint">
          {subtext && <span>{subtext}</span>}
          {trend && <span className="font-medium text-ink-muted">{trend}</span>}
        </div>
      )}
    </Card>
  )
}

export interface KbdProps extends React.HTMLAttributes<HTMLElement> {}

export const Kbd: React.FC<KbdProps> = ({ className, children, ...props }) => {
  return (
    <kbd
      className={cn(
        'inline-flex items-center justify-center h-5 min-w-[20px] px-1.5 text-[11px] font-mono font-medium text-ink-muted bg-canvas border border-border rounded-[4px] select-none',
        className
      )}
      {...props}
    >
      {children}
    </kbd>
  )
}
