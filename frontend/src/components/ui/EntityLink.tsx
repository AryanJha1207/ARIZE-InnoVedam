import React from 'react'
import { Link } from 'react-router'
import { decisionHref, employeeHref, impactHref } from '@/lib/links'
import { cn } from '@/lib/cn'

type EntityKind = 'decision' | 'work' | 'employee'

interface EntityLinkProps {
  kind: EntityKind
  id: string
  decisionId?: string
  className?: string
  children?: React.ReactNode
}

export const EntityLink: React.FC<EntityLinkProps> = ({
  kind,
  id,
  decisionId,
  className,
  children,
}) => {
  if (!id || id === 'REDACTED' || id === 'System') {
    return <span className={className}>{children ?? id}</span>
  }

  const to =
    kind === 'decision'
      ? decisionHref(id)
      : kind === 'employee'
      ? employeeHref(id)
      : decisionId
      ? impactHref(decisionId, id)
      : `/impact-explorer?work=${encodeURIComponent(id)}`

  return (
    <Link
      to={to}
      onClick={(e) => e.stopPropagation()}
      className={cn(
        'inline-flex items-center rounded px-1.5 py-0.5 text-xs font-medium transition-colors',
        kind === 'decision' && 'bg-brand-50 text-brand-700 hover:bg-brand-100',
        kind === 'work' && 'bg-sky-50 text-sky-700 hover:bg-sky-100 font-mono',
        kind === 'employee' && 'bg-ws-100 text-ws-700 hover:bg-ws-200',
        className,
      )}
    >
      {children ?? id}
    </Link>
  )
}
