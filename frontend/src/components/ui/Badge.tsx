import React from 'react'
import { cn } from '@/lib/cn'

export type BadgeVariant = 'default' | 'success' | 'warning' | 'danger' | 'info' | 'brand' | 'violet'
export type BadgeSize = 'sm' | 'md'

interface BadgeProps {
  variant?: BadgeVariant
  size?: BadgeSize
  dot?: boolean
  children: React.ReactNode
  className?: string
}

const variantStyles: Record<BadgeVariant, string> = {
  default: 'bg-ws-100 text-ws-700 border-ws-200',
  success: 'bg-success-50 text-success-700 border-success-100',
  warning: 'bg-warning-50 text-warning-700 border-warning-100',
  danger:  'bg-danger-50 text-danger-700 border-danger-100',
  info:    'bg-info-50 text-info-600 border-info-100',
  brand:   'bg-brand-50 text-brand-700 border-brand-100',
  violet:  'bg-violet-50 text-violet-700 border-violet-100',
}

const dotColors: Record<BadgeVariant, string> = {
  default: 'bg-ws-400',
  success: 'bg-success-500',
  warning: 'bg-warning-500',
  danger:  'bg-danger-500',
  info:    'bg-info-500',
  brand:   'bg-brand-500',
  violet:  'bg-violet-500',
}

const sizeStyles: Record<BadgeSize, string> = {
  sm: 'h-5 text-[11px] leading-none px-2 gap-1',
  md: 'h-6 text-xs leading-none px-2.5 gap-1.5',
}

export const Badge: React.FC<BadgeProps> = ({
  variant = 'default',
  size = 'md',
  dot,
  children,
  className,
}) => (
  <span
    className={cn(
      'inline-flex items-center font-medium border rounded-full whitespace-nowrap shrink-0',
      variantStyles[variant],
      sizeStyles[size],
      className
    )}
  >
    {dot && (
      <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', dotColors[variant])} />
    )}
    {children}
  </span>
)
