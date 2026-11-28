import React from 'react'
import { AlertCircle, RefreshCw } from 'lucide-react'
import { Button } from './Button'
import { cn } from '@/lib/cn'
import type { ErrorResponse } from '@/types'

export interface ApiError {
  error: {
    code: string
    message: string
    details?: Record<string, unknown>
  }
}

export interface ErrorBannerProps {
  error: ApiError | Error | ErrorResponse | string | null | undefined
  onRetry?: () => void
  className?: string
}

const ERROR_CODE_MAP: Record<string, { title: string; defaultMessage: string }> = {
  unauthenticated: {
    title: 'Authentication Required',
    defaultMessage: 'You must provide a valid X-User header to access this resource.',
  },
  forbidden: {
    title: 'Access Restricted',
    defaultMessage: 'You do not have clearance or authority to perform this operation.',
  },
  not_found: {
    title: 'Resource Not Found',
    defaultMessage: 'The requested resource could not be found.',
  },
  invalid_transition: {
    title: 'Invalid Action Transition',
    defaultMessage: 'This action status cannot be transitioned to the requested state.',
  },
  conflict: {
    title: 'Conflict Detected',
    defaultMessage: 'The resource is in a conflicting state (e.g. already approved or reversed).',
  },
  needs_clarification: {
    title: 'Clarification Needed',
    defaultMessage: 'The provided decision text requires manual disambiguation.',
  },
  validation_error: {
    title: 'Validation Error',
    defaultMessage: 'The request payload failed structural validation checks.',
  },
  import_blocked: {
    title: 'Import Blocked',
    defaultMessage: 'Import failed due to data integrity violations in the workbook.',
  },
}

export const ErrorBanner: React.FC<ErrorBannerProps> = ({ error, onRetry, className }) => {
  if (!error) return null

  let code = 'error'
  let message = 'An unexpected error occurred.'
  let details: Record<string, unknown> | undefined

  if (typeof error === 'string') {
    message = error
  } else if ('error' in error && error.error) {
    code = error.error.code || 'error'
    message = error.error.message || message
    details = error.error.details
  } else if (error instanceof Error) {
    message = error.message
  }

  const mapped = ERROR_CODE_MAP[code]
  const title = mapped ? mapped.title : 'Operation Failed'
  const displayMsg = message || (mapped ? mapped.defaultMessage : 'An error occurred.')

  const allowedTransitions = details?.allowed as string[] | undefined

  return (
    <div
      role="alert"
      className={cn(
        'rounded-[8px] border border-[#FCA5A5] bg-[#FEF2F2] p-3 text-sm text-[#991B1B]',
        className
      )}
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" strokeWidth={1.5} />
        <div className="flex-1">
          <div className="font-semibold text-xs tracking-tight uppercase text-[#991B1B]">{title}</div>
          <div className="mt-0.5 text-xs text-[#7F1D1D] leading-relaxed">{displayMsg}</div>

          {allowedTransitions && Array.isArray(allowedTransitions) && allowedTransitions.length > 0 && (
            <div className="mt-1.5 text-xs text-[#7F1D1D]">
              <span className="font-medium">Allowed transitions:</span>{' '}
              <span className="font-mono bg-white/60 px-1 py-0.5 rounded border border-[#FCA5A5]/40">
                {allowedTransitions.join(', ')}
              </span>
            </div>
          )}
        </div>

        {onRetry && (
          <Button
            size="sm"
            variant="secondary"
            onClick={onRetry}
            className="shrink-0 h-6 px-2 text-xs border-[#FCA5A5] text-[#991B1B] hover:bg-[#FEE2E2]"
            leadingIcon={<RefreshCw className="w-3 h-3" />}
          >
            Retry
          </Button>
        )}
      </div>
    </div>
  )
}
