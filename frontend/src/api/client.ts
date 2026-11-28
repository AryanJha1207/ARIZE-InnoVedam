import type {
  Employee,
  OrgSummary,
  DashboardCounts,
  Issue,
  InterpretRequest,
  InterpretResult,
  CreateDecisionRequest,
  DecisionDetail,
  DecisionSummary,
  ExplainResponse,
  ProgramGraph,
  Notification,
  TransitionRequest,
  ResolveRequest,
  AuditEvent,
  BenchmarkResult,
  ReplayRequest,
  Clearance,
  ErrorResponse,
} from '@/types'

import * as mocks from './mocks'

export class ApiError extends Error {
  status: number
  code: string
  details?: Record<string, unknown>

  constructor(status: number, code: string, message: string, details?: Record<string, unknown>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

// Module-level current user ID state
let currentUserId: string = 'E030'
let currentClearance: Clearance = 'Confidential'

export function setClientUser(id: string, clearance: Clearance = 'Internal') {
  currentUserId = id
  currentClearance = clearance
}

export function getClientUserId(): string {
  return currentUserId
}

export function getClientClearance(): Clearance {
  return currentClearance
}

// Global switch for testing mock errors
declare global {
  interface Window {
    __ripple?: {
      failNext: (code: string | null) => void
      getNextFailure: () => string | null
    }
  }
}

let mockFailureNext: string | null = null

if (typeof window !== 'undefined') {
  window.__ripple = {
    failNext: (code: string | null) => {
      mockFailureNext = code
    },
    getNextFailure: () => mockFailureNext,
  }
}

let useMocksOverride: boolean | null = null

export function setMockMode(enabled: boolean) {
  useMocksOverride = enabled
}

export function isMockMode(): boolean {
  if (useMocksOverride !== null) return useMocksOverride
  return import.meta.env.VITE_USE_MOCKS === '1' || import.meta.env.VITE_USE_MOCKS === 'true'
}
const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

async function simulateDelay(min = 250, max = 500): Promise<void> {
  const ms = Math.floor(Math.random() * (max - min + 1)) + min
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function checkMockFailure(): void {
  if (mockFailureNext) {
    const code = mockFailureNext
    mockFailureNext = null
    const errData = mocks.getMockError(code)
    const errBody = errData.body as ErrorResponse
    throw new ApiError(
      errData.status,
      errBody.error?.code || code,
      errBody.error?.message || `Mock error: ${code}`,
      errBody.error?.details
    )
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const url = `${BASE_URL}${path}`
  const headers = new Headers(options.headers || {})

  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }

  // Always send X-User except for /api/health and /api/employees
  if (path !== '/api/health' && path !== '/api/employees') {
    headers.set('X-User', currentUserId)
  }

  let res: Response
  try {
    res = await fetch(url, { ...options, headers })
  } catch (err: unknown) {
    throw new ApiError(
      0,
      'network_error',
      err instanceof Error ? err.message : 'Network connection failed'
    )
  }

  if (!res.ok) {
    let errorData: ErrorResponse | null = null
    try {
      errorData = await res.json()
    } catch {
      // response wasn't json
    }

    const code = errorData?.error?.code || (res.status === 401 ? 'unauthenticated' : res.status === 403 ? 'forbidden' : res.status === 404 ? 'not_found' : 'server_error')
    const message = errorData?.error?.message || `HTTP ${res.status}: ${res.statusText}`
    const details = errorData?.error?.details

    throw new ApiError(res.status, code, message, details)
  }

  return res.json() as Promise<T>
}

export const endpoints = {
  health: '/api/health',
  employees: '/api/employees',
  orgSummary: '/api/org/summary',
  dashboard: '/api/dashboard',
  import: '/api/import',
  replay: '/api/replay',
  reset: '/api/reset',
  interpret: '/api/decisions/interpret',
  decisions: '/api/decisions',
  decisionDetail: (id: string) => `/api/decisions/${id}`,
  decisionPreview: (id: string) => `/api/decisions/${id}/preview`,
  decisionApprove: (id: string) => `/api/decisions/${id}/approve`,
  decisionProcess: (id: string) => `/api/decisions/${id}/process`,
  decisionReverse: (id: string) => `/api/decisions/${id}/reverse`,
  decisionExplain: (id: string) => `/api/decisions/${id}/explain`,
  programGraph: (id: string) => `/api/programs/${id}/graph`,
  notifications: '/api/notifications',
  notificationTransition: (id: string) => `/api/notifications/${id}/transition`,
  notificationResolve: (id: string) => `/api/notifications/${id}/resolve`,
  audit: '/api/audit',
  benchmark: '/api/benchmark/run',
} as const

export const api = {
  // P0 - Health
  async getHealth(): Promise<{ ok: boolean }> {
    if (isMockMode()) {
      await simulateDelay(100, 200)
      checkMockFailure()
      return { ok: true }
    }
    return request<{ ok: boolean }>('/api/health')
  },

  // P0 - Employees
  async getEmployees(): Promise<Employee[]> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      return mocks.getMockEmployees()
    }
    return request<Employee[]>('/api/employees')
  },

  // P0 - Org Summary
  async getOrgSummary(): Promise<OrgSummary> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      return mocks.getMockOrgSummary()
    }
    return request<OrgSummary>('/api/org/summary')
  },

  // P0 - Dashboard
  async getDashboard(): Promise<DashboardCounts> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      return mocks.getMockDashboard()
    }
    return request<DashboardCounts>('/api/dashboard')
  },

  // P0 - Ingest / Import
  async importWorkbook(file?: File): Promise<{ ok: boolean; counts: Record<string, number>; issues: Issue[] }> {
    if (isMockMode()) {
      await simulateDelay(400, 700)
      checkMockFailure()
      return mocks.getMockImportReport()
    }
    const formData = new FormData()
    if (file) {
      formData.append('file', file)
    }
    return request<{ ok: boolean; counts: Record<string, number>; issues: Issue[] }>('/api/import', {
      method: 'POST',
      body: file ? formData : undefined,
    })
  },

  // P0 - Replay
  async replay(split?: ReplayRequest['split']): Promise<{ processed: number; held_drafts: number }> {
    if (isMockMode()) {
      await simulateDelay(400, 700)
      checkMockFailure()
      return mocks.getMockReplay()
    }
    return request<{ processed: number; held_drafts: number }>('/api/replay', {
      method: 'POST',
      body: JSON.stringify({ split }),
    })
  },

  // P0 - Reset
  async reset(): Promise<{ ok: boolean }> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      return { ok: true }
    }
    return request<{ ok: boolean }>('/api/reset', { method: 'POST' })
  },

  // P0 - Interpret
  async interpret(req: InterpretRequest): Promise<InterpretResult> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      return mocks.getMockInterpret(req.text)
    }
    return request<InterpretResult>('/api/decisions/interpret', {
      method: 'POST',
      body: JSON.stringify(req),
    })
  },

  // P0 - Create Decision
  async createDecision(req: CreateDecisionRequest): Promise<DecisionDetail> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      return mocks.getMockCreateDecision(req)
    }
    return request<DecisionDetail>('/api/decisions', {
      method: 'POST',
      body: JSON.stringify(req),
    })
  },

  // P0 - List Decisions
  async listDecisions(q?: { status?: string; program_id?: string }): Promise<DecisionSummary[]> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      let list = mocks.getMockDecisions(currentClearance)
      if (q?.status) list = list.filter((d) => d.status === q.status)
      if (q?.program_id) list = list.filter((d) => d.program_id === q.program_id)
      return list
    }
    const params = new URLSearchParams()
    if (q?.status) params.set('status', q.status)
    if (q?.program_id) params.set('program_id', q.program_id)
    const queryString = params.toString() ? `?${params.toString()}` : ''
    return request<DecisionSummary[]>(`/api/decisions${queryString}`)
  },

  // P0 - Get Decision
  async getDecision(id: string): Promise<DecisionDetail> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      return mocks.getMockDecision(id, currentClearance)
    }
    return request<DecisionDetail>(`/api/decisions/${id}`)
  },

  // P1 - Preview Decision
  async previewDecision(id: string): Promise<DecisionDetail> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      return mocks.getMockPreviewDecision()
    }
    return request<DecisionDetail>(`/api/decisions/${id}/preview`)
  },

  // P0 - Approve Decision
  async approveDecision(id: string): Promise<DecisionDetail> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      return mocks.getMockDecision(id, currentClearance)
    }
    return request<DecisionDetail>(`/api/decisions/${id}/approve`, { method: 'POST' })
  },

  // P0 - Process Decision
  async processDecision(id: string): Promise<DecisionDetail> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      return mocks.getMockDecision(id, currentClearance)
    }
    return request<DecisionDetail>(`/api/decisions/${id}/process`, { method: 'POST' })
  },

  // P0 - Reverse Decision
  async reverseDecision(id: string, text?: string): Promise<DecisionDetail> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      return mocks.getMockDecision('B010', currentClearance)
    }
    return request<DecisionDetail>(`/api/decisions/${id}/reverse`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    })
  },

  // P1 - Explain Decision
  async explainDecision(id: string): Promise<ExplainResponse> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      return mocks.getMockExplain()
    }
    return request<ExplainResponse>(`/api/decisions/${id}/explain`, { method: 'POST' })
  },

  // P1 - Program Graph
  async getProgramGraph(programId: string): Promise<ProgramGraph> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      return mocks.getMockGraph()
    }
    return request<ProgramGraph>(`/api/programs/${programId}/graph`)
  },

  // P0 - List Notifications
  async listNotifications(q?: { mine?: boolean; decision_id?: string; status?: string }): Promise<Notification[]> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      let notifs = mocks.getMockNotifications(q?.mine ?? true)
      if (q?.decision_id) notifs = notifs.filter((n) => n.decision_id === q.decision_id)
      if (q?.status) notifs = notifs.filter((n) => n.status === q.status)
      return notifs
    }
    const params = new URLSearchParams()
    if (q?.mine !== undefined) params.set('mine', String(q.mine))
    if (q?.decision_id) params.set('decision_id', q.decision_id)
    if (q?.status) params.set('status', q.status)
    const queryString = params.toString() ? `?${params.toString()}` : ''
    return request<Notification[]>(`/api/notifications${queryString}`)
  },

  // P0 - Transition Notification
  async transition(id: string, req: TransitionRequest): Promise<Notification> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      const n = mocks.getMockTransition()
      n.status = req.to
      return n
    }
    return request<Notification>(`/api/notifications/${id}/transition`, {
      method: 'POST',
      body: JSON.stringify(req),
    })
  },

  // P1 - Resolve Notification Review
  async resolveReview(id: string, req: ResolveRequest): Promise<Notification> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      const n = mocks.getMockTransition()
      n.status = req.resolution === 'withdraw' ? 'Withdrawn' : 'Completed'
      return n
    }
    return request<Notification>(`/api/notifications/${id}/resolve`, {
      method: 'POST',
      body: JSON.stringify(req),
    })
  },

  // P0 - Audit
  async getAudit(q?: { decision_id?: string; chain?: boolean; limit?: number }): Promise<AuditEvent[]> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      let list = mocks.getMockAudit(currentClearance)
      if (q?.decision_id) {
        if (q?.chain) {
          // If chain is true and decision_id is B008, include B008 and B010 (reversal)
          if (q.decision_id === 'B008' || q.decision_id === 'B010') {
            list = list.filter((a) => a.decision_id === 'B008' || a.decision_id === 'B010')
          } else {
            list = list.filter((a) => a.decision_id === q.decision_id)
          }
        } else {
          list = list.filter((a) => a.decision_id === q.decision_id)
        }
      }
      if (q?.limit) list = list.slice(0, q.limit)
      return list
    }
    const params = new URLSearchParams()
    if (q?.decision_id) params.set('decision_id', q.decision_id)
    if (q?.chain) params.set('chain', 'true')
    if (q?.limit) params.set('limit', String(q.limit))
    const queryString = params.toString() ? `?${params.toString()}` : ''
    return request<AuditEvent[]>(`/api/audit${queryString}`)
  },

  // P1 - Benchmark
  async runBenchmark(split?: ReplayRequest['split']): Promise<BenchmarkResult> {
    if (isMockMode()) {
      await simulateDelay(500, 1000)
      checkMockFailure()
      return mocks.getMockBenchmark()
    }
    return request<BenchmarkResult>('/api/benchmark/run', {
      method: 'POST',
      body: JSON.stringify({ split: split || 'dev' }),
    })
  },
}
