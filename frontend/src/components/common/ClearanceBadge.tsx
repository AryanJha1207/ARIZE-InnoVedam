import React from 'react'
import { Lock } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { Clearance } from '@/types'

interface ClearanceBadgeProps {
  clearance: Clearance
  className?: string
}

export const ClearanceBadge: React.FC<ClearanceBadgeProps> = ({ clearance, className }) => {
  if (clearance === 'Internal') {
    return (
      <span
        className={cn(
          'inline-flex items-center px-2 py-0.5 rounded-[6px] text-xs font-medium bg-[#F1F5F9] text-slate-700 border border-border select-none shrink-0',
          className
        )}
      >
        Internal
      </span>
    )
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[6px] text-xs font-medium bg-[#F3F3F2] text-ink border border-[#D1D1CE] hatch-subtle select-none shrink-0',
        className
      )}
    >
      <Lock className="w-3 h-3 text-ink-muted shrink-0" strokeWidth={1.5} aria-hidden="true" />
      <span>Confidential</span>
    </span>
  )
}

export const RedactedBadge: React.FC<{ className?: string }> = ({ className }) => {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[6px] text-xs font-medium bg-[#F3F3F2] text-ink border border-[#D1D1CE] hatch-subtle select-none shrink-0',
        className
      )}
    >
      <Lock className="w-3 h-3 text-ink-muted shrink-0" strokeWidth={1.5} aria-hidden="true" />
      <span>Confidential</span>
    </span>
  )
}

interface RedactedProps {
  width?: string | number
  className?: string
  height?: string | number
}

export const Redacted: React.FC<RedactedProps> = ({
  width = '120px',
  height = '1.25rem',
  className,
}) => {
  const style: React.CSSProperties = {
    width: typeof width === 'number' ? `${width}px` : width,
    height: typeof height === 'number' ? `${height}px` : height,
  }

  return (
    <span
      role="text"
      aria-label="Hidden: confidential"
      style={style}
      className={cn(
        'inline-block align-middle rounded-[4px] bg-[#F3F3F2] border border-[#E6E6E3] hatch cursor-not-allowed select-none',
        className
      )}
    />
  )
}
