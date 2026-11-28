import React from 'react'
import { Link } from 'react-router'
import { motion } from 'motion/react'
import { Check, CornerUpLeft, CornerDownRight } from 'lucide-react'
import { Redacted } from '@/components/common/ClearanceBadge'
import { cn } from '@/lib/cn'
import type { DecisionStatus } from '@/types'

const STEPS: DecisionStatus[] = ['Draft', 'Approved', 'Reversed']

interface LifecycleStepperProps {
  status: DecisionStatus
  reverses?: string | null
  reversedBy?: string | null
  className?: string
}

export const LifecycleStepper: React.FC<LifecycleStepperProps> = ({
  status,
  reverses,
  reversedBy,
  className,
}) => {
  // Map Revised to Approved step progression
  const currentStepIndex =
    status === 'Draft' ? 0 : status === 'Approved' || status === 'Revised' ? 1 : 2

  return (
    <div className={cn('space-y-3', className)}>
      {/* Horizontal Stepper */}
      <div className="flex items-center w-full max-w-md py-2">
        {STEPS.map((step, idx) => {
          const isDone = idx < currentStepIndex
          const isCurrent = idx === currentStepIndex
          const isPending = idx > currentStepIndex

          return (
            <React.Fragment key={step}>
              {/* Connector Line */}
              {idx > 0 && (
                <div className="flex-1 h-[2px] bg-border mx-2 relative overflow-hidden">
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: idx <= currentStepIndex ? 1 : 0 }}
                    transition={{ duration: 0.3, ease: [0.2, 0, 0, 1] }}
                    style={{ originX: 0 }}
                    className="absolute inset-0 bg-ink"
                  />
                </div>
              )}

              {/* Step Node */}
              <div className="flex flex-col items-center gap-1.5 shrink-0">
                <div className="relative flex items-center justify-center">
                  {/* Current step pulsing ring */}
                  {isCurrent && (
                    <span
                      aria-hidden="true"
                      className="absolute w-7 h-7 rounded-full border border-accent animate-[ping_1.6s_cubic-bezier(0,0,0.2,1)_infinite] opacity-60 pointer-events-none"
                    />
                  )}

                  <div
                    className={cn(
                      'w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-semibold transition-colors duration-200 select-none',
                      isDone && 'bg-ink text-white',
                      isCurrent && 'bg-accent text-white shadow-sm ring-2 ring-accent/20',
                      isPending && 'bg-surface border border-border text-ink-muted'
                    )}
                  >
                    {isDone ? (
                      <Check className="w-3 h-3 text-white" strokeWidth={2} />
                    ) : (
                      <span>{idx + 1}</span>
                    )}
                  </div>
                </div>

                <span
                  className={cn(
                    'text-[11px] font-medium tracking-tight whitespace-nowrap',
                    isCurrent ? 'text-ink font-semibold' : 'text-ink-muted'
                  )}
                >
                  {step}
                </span>
              </div>
            </React.Fragment>
          )
        })}
      </div>

      {/* Linked Reversal Relationships Row */}
      {(reverses || reversedBy) && (
        <div className="flex flex-wrap items-center gap-4 text-xs pt-1 text-ink-muted">
          {reverses && (
            <div className="flex items-center gap-1.5">
              <CornerUpLeft className="w-3.5 h-3.5 text-accent shrink-0" />
              <span>Reverses</span>
              {reverses === 'REDACTED' ? (
                <Redacted width={50} height="1rem" className="align-middle" />
              ) : (
                <Link
                  to={`/decisions/${reverses}`}
                  className="font-mono text-xs font-semibold text-accent hover:underline bg-accent-subtle px-1.5 py-0.5 rounded border border-accent/20"
                >
                  {reverses}
                </Link>
              )}
            </div>
          )}

          {reversedBy && (
            <div className="flex items-center gap-1.5">
              <CornerDownRight className="w-3.5 h-3.5 text-[#BE123C] shrink-0" />
              <span>Reversed by</span>
              {reversedBy === 'REDACTED' ? (
                <Redacted width={50} height="1rem" className="align-middle" />
              ) : (
                <Link
                  to={`/decisions/${reversedBy}`}
                  className="font-mono text-xs font-semibold text-[#BE123C] hover:underline bg-[#FFE4E6] px-1.5 py-0.5 rounded border border-[#FECDD3]"
                >
                  {reversedBy}
                </Link>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
