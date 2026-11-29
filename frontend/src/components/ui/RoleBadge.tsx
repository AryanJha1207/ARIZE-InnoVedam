import { cn } from '@/lib/cn'

interface RoleBadgeProps {
  role: string
  size?: 'sm' | 'md'
  className?: string
}

const sizeStyles: Record<NonNullable<RoleBadgeProps['size']>, string> = {
  sm: 'px-2 py-0.5 text-[11px]',
  md: 'px-2.5 py-1 text-[12.5px]',
}

const roleStyles: Record<string, string> = {
  Executive: 'bg-success-100 text-success-700 border-success-200',
  Manager: 'bg-brand-100 text-brand-700 border-brand-200',
  Lead: 'bg-warning-100 text-warning-700 border-warning-200',
  Specialist: 'bg-info-100 text-info-700 border-info-200',
  Associate: 'bg-ws-100 text-ws-700 border-ws-200',
}

const roleIcons: Record<string, string> = {
  Executive: '👑',
  Manager: '👥',
  Lead: '⭐',
  Specialist: '💼',
  Associate: '👤',
}

export const RoleBadge: React.FC<RoleBadgeProps> = ({
  role,
  size = 'md',
  className,
}) => (
  <span
    className={cn(
      'inline-flex items-center gap-1 font-medium rounded-full border',
      roleStyles[role] || 'bg-ws-100 text-ws-700 border-ws-200',
      sizeStyles[size],
      className
    )}
    title={`Role: ${role}`}
  >
    <span className="relative top-[1px]" aria-hidden="true">{roleIcons[role] || '👤'}</span>
    {role}
  </span>
)
