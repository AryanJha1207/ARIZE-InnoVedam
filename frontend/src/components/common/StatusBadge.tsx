import React from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { cn } from '@/lib/cn'
import type { ActionStatus, DecisionStatus } from '@/types'

type AnyStatus = ActionStatus | DecisionStatus

interface StatusBadgeProps {
  status: AnyStatus
  className?: string
  strikeThrough?: boolean
}

interface StatusConfig {
  label: string
  bg: string
  fg: string
  dot: string
}

const STATUS_CONFIGS: Record<AnyStatus, StatusConfig> = {
  // DecisionStatus
  Draft: {
    label: 'Draft',
    bg: 'bg-slate-100',
    fg: 'text-slate-700',
    dot: 'bg-slate-500',
  },
  Approved: {
    label: 'Approved',
    bg: 'bg-[#EAF7EE]',
    fg: 'text-[#15653A]',
    dot: 'bg-[#1A7F4B]',
  },
  Revised: {
    label: 'Revised',
    bg: 'bg-[#EEF2FF]',
    fg: 'text-[#3730A3]',
    dot: 'bg-[#4F46E5]',
  },
  Reversed: {
    label: 'Reversed',
    bg: 'bg-[#FFE4E6]',
    fg: 'text-[#881337]',
    dot: 'bg-[#BE123C]',
  },

  // ActionStatus
  Pending: {
    label: 'Pending',
    bg: 'bg-[#FEF9C3]',
    fg: 'text-[#854D0E]',
    dot: 'bg-[#D97706]',
  },
  Acknowledged: {
    label: 'Acknowledged',
    bg: 'bg-[#EFF6FF]',
    fg: 'text-[#1E40AF]',
    dot: 'bg-[#2563EB]',
  },
  InProgress: {
    label: 'In Progress',
    bg: 'bg-[#EEF2FF]',
    fg: 'text-[#1F4FD8]',
    dot: 'bg-[#1F4FD8]',
  },
  Completed: {
    label: 'Completed',
    bg: 'bg-[#EAF7EE]',
    fg: 'text-[#15653A]',
    dot: 'bg-[#1A7F4B]',
  },
  Blocked: {
    label: 'Blocked',
    bg: 'bg-[#FEE2E2]',
    fg: 'text-[#991B1B]',
    dot: 'bg-[#DC2626]',
  },
  Withdrawn: {
    label: 'Withdrawn',
    bg: 'bg-[#F3F4F6]',
    fg: 'text-[#6B7280]',
    dot: 'bg-[#9CA3AF]',
  },
  ReviewRequired: {
    label: 'Review Required',
    bg: 'bg-[#FFEDD5]',
    fg: 'text-[#9A3412]',
    dot: 'bg-[#EA580C]',
  },
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, className, strikeThrough }) => {
  const config = STATUS_CONFIGS[status] || {
    label: status,
    bg: 'bg-gray-100',
    fg: 'text-gray-700',
    dot: 'bg-gray-400',
  }

  const isWithdrawn = status === 'Withdrawn' || strikeThrough

  return (
    <div
      className={cn(
        'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[6px] text-xs font-medium border border-transparent select-none shrink-0',
        config.bg,
        config.fg,
        className
      )}
    >
      <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', config.dot)} aria-hidden="true" />
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={status}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.12 }}
          className={cn(isWithdrawn && 'line-through opacity-85')}
        >
          {config.label}
        </motion.span>
      </AnimatePresence>
    </div>
  )
}
