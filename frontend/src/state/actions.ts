import { useCallback } from 'react'
import { useSWRConfig } from 'swr'
import { ApiError, api, endpoints } from '@/api/client'
import type { DecisionDetail, DecisionSummary, Notification } from '@/types'
import { canActOnDecision, type Session } from '@/lib/roles'

export interface DecisionActionState {
  preview: boolean
  approve: boolean
  process: boolean
  reverse: boolean
  revise: boolean
}

export function decisionActions(decision: DecisionSummary | DecisionDetail, session: Session): DecisionActionState {
  const canAct = canActOnDecision(decision, session)
  const row = 'decision' in decision ? decision.decision : decision
  return {
    preview: row.status === 'Draft',
    approve: row.status === 'Draft' && canAct,
    process: row.status === 'Approved' && !row.processed && canAct,
    reverse: row.status === 'Approved' && row.processed && canAct,
    revise: false,
  }
}

export function explainError(error: ApiError | Error): string {
  if (!(error instanceof ApiError)) return 'Something went wrong. Please try again.'
  if (error.status === 0) return 'Unable to reach the server. Check your connection and try again.'
  if (error.status === 403) return 'Only the decider or their manager can do this.'
  if (error.status === 409) return 'This decision is no longer in the right state. Refresh and try again.'
  if (error.status === 422 && error.code === 'needs_clarification') return 'Additional clarification is needed before this decision can be saved.'
  if (error.status === 422 && error.details) {
    return Object.entries(error.details).map(([field, value]) => `${field}: ${String(value)}`).join('\n') || error.message
  }
  if (error.status === 501) return 'This action is not available yet.'
  return error.message || 'The request failed. Please try again.'
}

export function reviewableDecisions(decisions: DecisionSummary[], session: Session): DecisionSummary[] {
  return decisions.filter((decision) => (decision.status === 'Approved' || decision.status === 'Reversed') && canActOnDecision(decision, session))
}

export function reviewQueueItems(notifications: Notification[]): Notification[] {
  return notifications.filter((notification) => notification.status === 'ReviewRequired')
}

export async function fetchReviewQueueItems(
  decisions: DecisionSummary[],
  session: Session,
  listByDecision: (decisionId: string) => Promise<Notification[]>,
): Promise<Notification[]> {
  const targets = reviewableDecisions(decisions, session)
  const results = await Promise.all(targets.map((decision) => listByDecision(decision.decision_id)))
  return reviewQueueItems(results.flat())
}

export function useRippleActions() {
  const { mutate } = useSWRConfig()
  const refresh = useCallback(async () => {
    await mutate(() => true)
  }, [mutate])

  const createDraft = useCallback(async (input: Parameters<typeof api.createDecision>[0]) => {
    const detail = await api.createDecision(input)
    await mutate((key) => Array.isArray(key) && key[0] === endpoints.decisionDetail(detail.decision.decision_id), detail, { revalidate: false })
    await refresh()
    return detail
  }, [mutate, refresh])

  const approve = useCallback(async (id: string) => {
    const detail = await api.approveDecision(id)
    await mutate((key) => Array.isArray(key) && key[0] === endpoints.decisionDetail(id), detail, { revalidate: false })
    await refresh()
    return detail
  }, [mutate, refresh])

  const processDecision = useCallback(async (id: string) => {
    const detail = await api.processDecision(id)
    await mutate((key) => Array.isArray(key) && key[0] === endpoints.decisionDetail(id), detail, { revalidate: false })
    await refresh()
    return detail
  }, [mutate, refresh])

  const reverse = useCallback(async (id: string, text?: string) => {
    const detail = await api.reverseDecision(id, text)
    await mutate((key) => Array.isArray(key) && key[0] === endpoints.decisionDetail(detail.decision.decision_id), detail, { revalidate: false })
    await refresh()
    return detail
  }, [mutate, refresh])

  const removeDecision = useCallback(async (id: string) => {
    const res = await api.deleteDecision(id)
    await mutate((key) => Array.isArray(key) && key[0] === endpoints.decisionDetail(id), undefined, { revalidate: false })
    await refresh()
    return res
  }, [mutate, refresh])

  return { createDraft, approve, processDecision, reverse, removeDecision, refresh }
}
