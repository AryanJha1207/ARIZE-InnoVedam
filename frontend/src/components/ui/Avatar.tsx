import React from 'react'
import { cn } from '@/lib/cn'

export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

interface AvatarProps {
  name: string
  src?: string
  size?: AvatarSize
  className?: string
}

const sizeMap: Record<AvatarSize, { container: string; text: string }> = {
  xs: { container: 'w-6 h-6', text: 'text-[9px]' },
  sm: { container: 'w-7 h-7', text: 'text-[10px]' },
  md: { container: 'w-8 h-8', text: 'text-xs' },
  lg: { container: 'w-10 h-10', text: 'text-sm' },
  xl: { container: 'w-12 h-12', text: 'text-base' },
}

/** Deterministic gradient from name */
function nameToGradient(name: string): string {
  const gradients = [
    'from-brand-500 to-violet-500',
    'from-brand-600 to-brand-400',
    'from-violet-500 to-violet-700',
    'from-success-600 to-brand-500',
    'from-warning-500 to-danger-500',
    'from-brand-700 to-violet-600',
  ]
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) | 0
  return gradients[Math.abs(hash) % gradients.length]
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export const Avatar: React.FC<AvatarProps> = ({ name, src, size = 'md', className }) => {
  const { container, text } = sizeMap[size]
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={cn('rounded-full object-cover shrink-0', container, className)}
      />
    )
  }
  return (
    <div
      className={cn(
        'rounded-full shrink-0 flex items-center justify-center font-semibold text-white bg-gradient-to-br',
        nameToGradient(name),
        container,
        className
      )}
      aria-label={name}
      title={name}
    >
      <span className={text}>{getInitials(name)}</span>
    </div>
  )
}
