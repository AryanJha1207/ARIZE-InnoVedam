import { useState, useCallback } from 'react'
import useSWR, { useSWRConfig } from 'swr'
import type {
  DecisionSummary,
  DecisionDetail,
  DashboardCounts,
  AuditEvent,
  Notification,
  OrgSummary,
  ProgramGraph,
  ExplainResponse,
} from '@/types'
import { api, endpoints, ApiError } from '@/api/client'
import { useCurrentUser } from './user'

/**
 * Hook to list decisions. Keyed by [endpoint, currentUserId, params]
 */
export function useDecisions(q?: { status?: string; program_id?: string }) {
  const { user } = useCurrentUser()
  const userId = user?.employee_id || 'anonymous'

  return useSWR<DecisionSummary[], ApiError>(
    [endpoints.decisions, userId, q?.status ?? '', q?.program_id ?? ''],
    () => api.listDecisions(q),
    {
      keepPreviousData: false,
    }
  )
}

/**
 * Hook to get a single decision detail. Keyed by [endpoint, currentUserId, id]
 */
export function useDecision(id: string | null | undefined) {
  const { user } = useCurrentUser()
  const userId = user?.employee_id || 'anonymous'

  return useSWR<DecisionDetail, ApiError>(
    id ? [endpoints.decisionDetail(id), userId, id] : null,
    () => api.getDecision(id!)
  )
}

export function usePreview(id: string | null | undefined, enabled = true) {
  const { user } = useCurrentUser()
  const userId = user?.employee_id || 'anonymous'
  return useSWR<DecisionDetail, ApiError>(
    id && enabled ? [endpoints.decisionPreview(id), userId, id] : null,
    () => api.previewDecision(id!)
  )
}

export function useExplain(id: string | null | undefined) {
  const [data, setData] = useState<ExplainResponse | undefined>()
  const [error, setError] = useState<ApiError | undefined>()
  const [isLoading, setIsLoading] = useState(false)
  const trigger = useCallback(async () => {
    if (!id) return
    setIsLoading(true)
    setError(undefined)
    try {
      const result = await api.explainDecision(id)
      setData(result)
      return result
    } catch (err) {
      const apiError = err instanceof ApiError ? err : new ApiError(0, 'network_error', String(err))
      setError(apiError)
      throw apiError
    } finally {
      setIsLoading(false)
    }
  }, [id])
  return { data, error, isLoading, trigger }
}

export function useAcknowledgements(id: string | null | undefined, enabled = true) {
  const { user } = useCurrentUser()
  const userId = user?.employee_id || 'anonymous'
  return useSWR<unknown[], ApiError>(
    id && enabled ? [endpoints.decisionAcknowledgements(id), userId, id] : null,
    () => api.getAcknowledgements(id!)
  )
}

/**
 * Hook to get dashboard counts. Keyed by [endpoint, currentUserId]
 */
export function useDashboard() {
  const { user } = useCurrentUser()
  const userId = user?.employee_id || 'anonymous'

  return useSWR<DashboardCounts, ApiError>(
    [endpoints.dashboard, userId],
    () => api.getDashboard()
  )
}

/**
 * Hook to get audit events. Keyed by [endpoint, currentUserId, params]
 */
export function useAudit(q?: { decision_id?: string; chain?: boolean; limit?: number }) {
  const { user } = useCurrentUser()
  const userId = user?.employee_id || 'anonymous'

  return useSWR<AuditEvent[], ApiError>(
    [endpoints.audit, userId, q?.decision_id ?? '', q?.chain ?? false, q?.limit ?? 200],
    () => api.getAudit(q)
  )
}

/**
 * Hook to list notifications. Keyed by [endpoint, currentUserId, params]
 */
export function useNotifications(q?: { mine?: boolean; decision_id?: string; status?: string }) {
  const { user } = useCurrentUser()
  const userId = user?.employee_id || 'anonymous'

  return useSWR<Notification[], ApiError>(
    [endpoints.notifications, userId, q?.mine ?? true, q?.decision_id ?? '', q?.status ?? ''],
    () => api.listNotifications(q)
  )
}

/**
 * Hook to get organization summary. Keyed by [endpoint, currentUserId]
 */
export function useOrgSummary() {
  const { user } = useCurrentUser()
  const userId = user?.employee_id || 'anonymous'

  return useSWR<OrgSummary, ApiError>(
    [endpoints.orgSummary, userId],
    () => api.getOrgSummary()
  )
}

/**
 * Hook to get program graph. Keyed by [endpoint, currentUserId, programId]
 */
export function useProgramGraph(programId: string | null | undefined) {
  const { user } = useCurrentUser()
  const userId = user?.employee_id || 'anonymous'

  return useSWR<ProgramGraph, ApiError>(
    programId ? [endpoints.programGraph(programId), userId, programId] : null,
    () => api.getProgramGraph(programId!)
  )
}

/**
 * Helper to wrap mutating action calls with { run, pending, error }
 * and automatic revalidation of related SWR keys.
 */
export function useAction<TArgs extends unknown[], TResult>(
  actionFn: (...args: TArgs) => Promise<TResult>,
  revalidateMatch?: string | RegExp
) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<ApiError | Error | null>(null)
  const { mutate } = useSWRConfig()

  const run = useCallback(
    async (...args: TArgs): Promise<TResult | null> => {
      setPending(true)
      setError(null)
      try {
        const result = await actionFn(...args)
        if (revalidateMatch) {
          // Revalidate matched keys
          mutate(
            (key) => {
              if (typeof key === 'string') {
                return typeof revalidateMatch === 'string'
                  ? key.includes(revalidateMatch)
                  : revalidateMatch.test(key)
              }
              if (Array.isArray(key) && typeof key[0] === 'string') {
                return typeof revalidateMatch === 'string'
                  ? key[0].includes(revalidateMatch)
                  : revalidateMatch.test(key[0])
              }
              return false
            },
            undefined,
            { revalidate: true }
          )
        }
        return result
      } catch (err: unknown) {
        const errorObj = err instanceof ApiError ? err : new Error(String(err))
        setError(errorObj)
        return null
      } finally {
        setPending(false)
      }
    },
    [actionFn, revalidateMatch, mutate]
  )

  return { run, pending, error, setError }
}
