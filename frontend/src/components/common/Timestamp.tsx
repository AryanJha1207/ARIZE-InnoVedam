import React from 'react'
import { formatTimestamp, toIsoString } from '@/lib/time'
import { Tooltip } from './Tooltip'
import { cn } from '@/lib/cn'

interface TimestampProps {
  value: string | Date | null | undefined
  className?: string
}

export const Timestamp: React.FC<TimestampProps> = ({ value, className }) => {
  const formatted = formatTimestamp(value)
  const iso = toIsoString(value)

  if (!value || formatted === '—') {
    return <span className={cn('text-ink-faint font-mono text-xs num', className)}>—</span>
  }

  return (
    <Tooltip content={`ISO: ${iso}`}>
      <time dateTime={iso} className={cn('font-mono text-xs text-ink-muted num cursor-help', className)}>
        {formatted}
      </time>
    </Tooltip>
  )
}
