import React from 'react'
import { cn } from '@/lib/cn'

interface CardProps {
  variant?: 'default' | 'muted' | 'flat'
  padding?: 'none' | 'sm' | 'md' | 'lg'
  className?: string
  children?: React.ReactNode
  onClick?: () => void
}

const paddingMap = {
  none: '',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
}

export const Card: React.FC<CardProps> = ({
  variant = 'default',
  padding = 'md',
  className,
  children,
  onClick,
}) => (
  <div
    onClick={onClick}
    className={cn(
      'rounded-xl border transition-all duration-150',
      variant === 'default' && 'bg-white border-ws-200 shadow-xs hover:shadow-sm',
      variant === 'muted' && 'bg-ws-50 border-ws-200',
      variant === 'flat' && 'bg-white border-ws-100',
      onClick && 'cursor-pointer hover:border-ws-300 hover:shadow-sm',
      paddingMap[padding],
      className
    )}
  >
    {children}
  </div>
)

export const CardHeader: React.FC<{ className?: string; children?: React.ReactNode }> = ({
  className,
  children,
}) => (
  <div className={cn('flex items-center justify-between gap-3 mb-4', className)}>
    {children}
  </div>
)

export const CardTitle: React.FC<{ className?: string; children?: React.ReactNode }> = ({
  className,
  children,
}) => (
  <h3 className={cn('text-sm font-semibold text-ws-900', className)}>{children}</h3>
)

export const CardContent: React.FC<{ className?: string; children?: React.ReactNode }> = ({
  className,
  children,
}) => <div className={cn(className)}>{children}</div>

export const CardFooter: React.FC<{ className?: string; children?: React.ReactNode }> = ({
  className,
  children,
}) => (
  <div className={cn('flex items-center justify-between pt-4 mt-4 border-t border-ws-100', className)}>
    {children}
  </div>
)
