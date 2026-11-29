import { cn } from '@/lib/cn'

interface RedactedProps {
  children?: React.ReactNode
  className?: string
  title?: string
}

export const Redacted: React.FC<RedactedProps> = ({
  children,
  className,
  title = 'Restricted',
}) => (
  <span
    className={cn(
      'relative inline-flex items-center justify-center font-mono text-[12px] font-medium',
      'bg-ws-100 text-ws-500 border border-ws-200 rounded',
      'hatch',
      className
    )}
    title={title}
    role="img"
    aria-label={title}
  >
    {children ?? 'REDACTED'}
  </span>
)
