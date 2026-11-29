import { cn } from '@/lib/cn'

interface ClearanceBadgeProps {
  clearance: 'Internal' | 'Confidential'
  size?: 'sm' | 'md'
  className?: string
  children?: React.ReactNode
}

const sizeStyles: Record<NonNullable<ClearanceBadgeProps['size']>, string> = {
  sm: 'px-2 py-0.5 text-[11px]',
  md: 'px-2.5 py-1 text-[12.5px]',
}

const clearanceStyles: Record<'Internal' | 'Confidential', string> = {
  Internal: 'bg-brand-100 text-brand-700 border-brand-200',
  Confidential: 'bg-danger-100 text-danger-700 border-danger-200',
}

const clearanceIcons: Record<'Internal' | 'Confidential', string> = {
  Internal: '🛡️',
  Confidential: '🔒',
}

export const ClearanceBadge: React.FC<ClearanceBadgeProps> = ({
  clearance,
  size = 'md',
  className,
  children,
}) => (
  <span
    className={cn(
      'inline-flex items-center gap-1 font-medium rounded-full border',
      clearanceStyles[clearance],
      sizeStyles[size],
      className
    )}
    title={`Clearance: ${clearance}`}
  >
    <span className="relative top-[1px]" aria-hidden="true">{clearanceIcons[clearance]}</span>
    {children ?? clearance}
  </span>
)
