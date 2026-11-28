import React from 'react'
import { cn } from '@/lib/cn'

interface SkeletonProps {
  className?: string
}

/** Base shimmer skeleton */
export const Skeleton: React.FC<SkeletonProps> = ({ className }) => (
  <div
    className={cn(
      'animate-pulse rounded-md bg-ws-200',
      className
    )}
  />
)

export const SkeletonText: React.FC<{ lines?: number; className?: string }> = ({
  lines = 3,
  className,
}) => (
  <div className={cn('space-y-2', className)}>
    {Array.from({ length: lines }).map((_, i) => (
      <Skeleton
        key={i}
        className={cn('h-4', i === lines - 1 && lines > 1 ? 'w-3/4' : 'w-full')}
      />
    ))}
  </div>
)

export const SkeletonAvatar: React.FC<{ size?: number; className?: string }> = ({
  size = 32,
  className,
}) => (
  <div
    className={cn('animate-pulse rounded-full bg-ws-200 shrink-0', className)}
    style={{ width: size, height: size }}
  />
)

export const SkeletonCard: React.FC<{ className?: string }> = ({ className }) => (
  <div className={cn('bg-white border border-ws-200 rounded-xl p-5 space-y-4', className)}>
    <div className="flex items-center gap-3">
      <SkeletonAvatar />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-3.5 w-1/2" />
        <Skeleton className="h-3 w-1/3" />
      </div>
    </div>
    <SkeletonText lines={3} />
  </div>
)
