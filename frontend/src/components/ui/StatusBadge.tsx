import { cn } from '@/lib/cn'

interface StatusBadgeProps {
  children: React.ReactNode
  tone?: 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'brand'
  size?: 'sm' | 'md'
  className?: string
}

const toneStyles: Record<NonNullable<StatusBadgeProps['tone']>, string> = {
  success: 'bg-success-100 text-success-700 border-success-200',
  warning: 'bg-warning-100 text-warning-700 border-warning-200',
  danger: 'bg-danger-100 text-danger-700 border-danger-200',
  info: 'bg-brand-100 text-brand-700 border-brand-200',
  neutral: 'bg-ws-100 text-ws-700 border-ws-200',
  brand: 'bg-brand-100 text-brand-700 border-brand-200',
}

const sizeStyles: Record<NonNullable<StatusBadgeProps['size']>, string> = {
  sm: 'px-2 py-0.5 text-[11px]',
  md: 'px-2.5 py-1 text-[12.5px]',
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  children,
  tone = 'neutral',
  size = 'md',
  className,
}) => (
  <span
    className={cn(
      'inline-flex items-center gap-1 font-medium rounded-full border',
      toneStyles[tone],
      sizeStyles[size],
      className
    )}
  >
    {children}
  </span>
)
