import React from 'react'
import { cn } from '@/lib/cn'

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  width?: string | number
  height?: string | number
}

export const Skeleton: React.FC<SkeletonProps> = ({ width, height, className, style, ...props }) => {
  return (
    <div
      aria-hidden="true"
      style={{
        width: typeof width === 'number' ? `${width}px` : width,
        height: typeof height === 'number' ? `${height}px` : height,
        ...style,
      }}
      className={cn('animate-pulse bg-[#E6E6E3]/60 rounded-[4px]', className)}
      {...props}
    />
  )
}

export const SkeletonLine: React.FC<{ className?: string; width?: string | number }> = ({
  className,
  width = '100%',
}) => <Skeleton height="1rem" width={width} className={cn('rounded-[4px]', className)} />

export const SkeletonBlock: React.FC<{ className?: string; height?: string | number }> = ({
  className,
  height = '80px',
}) => <Skeleton height={height} width="100%" className={cn('rounded-[8px]', className)} />

export const SkeletonRow: React.FC<{ className?: string }> = ({ className }) => {
  return (
    <div className={cn('flex items-center gap-3 py-2', className)}>
      <Skeleton width="24px" height="24px" className="rounded-[4px] shrink-0" />
      <div className="flex-1 space-y-1.5">
        <SkeletonLine width="60%" />
        <SkeletonLine width="40%" className="h-3" />
      </div>
      <Skeleton width="60px" height="20px" className="rounded-[6px] shrink-0" />
    </div>
  )
}
