import React from 'react'
import { cn } from '@/lib/cn'
import { Button } from './Button'
import type { LucideIcon } from 'lucide-react'

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  description?: string
  action?: {
    label: string
    onClick: () => void
  }
  className?: string
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  description,
  action,
  className,
}) => (
  <div
    className={cn(
      'flex flex-col items-center justify-center text-center py-16 px-6',
      className
    )}
  >
    <div className="w-12 h-12 rounded-2xl bg-ws-100 flex items-center justify-center mb-4">
      <Icon size={22} className="text-ws-400" />
    </div>
    <p className="text-sm font-semibold text-ws-700 mb-1">{title}</p>
    {description && (
      <p className="text-sm text-ws-500 max-w-xs">{description}</p>
    )}
    {action && (
      <Button variant="secondary" size="sm" className="mt-5" onClick={action.onClick}>
        {action.label}
      </Button>
    )}
  </div>
)
