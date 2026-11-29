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
  LoginRequest,
  LoginResponse,
  Clearance,
  ErrorResponse,
} from '@/types'

import * as mocks from './mocks'
import {
  toDashboard,
  toDecisionSummary,
  toDecisionDetail,
  toOrgSummary,
  toNotification,
  toAuditEvent,
  toGraph,
  toInterpretResult,
  toExplain,
  toBenchmark,
} from './adapters'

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

// Module-level current user ID & auth token state
let currentUserId = ''
let currentClearance: Clearance = 'Internal'
let currentAuthToken = ''

export function setClientUser(id: string, clearance: Clearance = 'Internal') {
  currentUserId = id
  currentClearance = clearance
}

export function setClientToken(token: string) {
  currentAuthToken = token
}

export function getClientToken(): string {
  return currentAuthToken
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
const BASE_URL = import.meta.env.VITE_API_URL ?? (import.meta.env.PROD ? '' : 'http://localhost:8000')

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

interface RequestOptions extends RequestInit {
  asUser?: string // Override X-User header (for Access Preview in Dev 3)
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const url = `${BASE_URL}${path}`
  const headers = new Headers(options.headers || {})

  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }

  // Send Authorization Bearer token when signed in, plus X-User for compatibility/override
  const userHeader = options.asUser ?? currentUserId
  const isPublicAuthPath = path === '/api/health' || path === '/api/employees' || path === '/api/auth/login' || path === '/api/auth/logout'
  if (!isPublicAuthPath) {
    if (currentAuthToken && !options.asUser) {
      headers.set('Authorization', `Bearer ${currentAuthToken}`)
    }
    if (userHeader) {
      headers.set('X-User', userHeader)
    }
  }

  let res: Response
  try {
    const { asUser, ...fetchOptions } = options
    res = await fetch(url, { ...fetchOptions, headers })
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
  authLogin: '/api/auth/login',
  authLogout: '/api/auth/logout',
  authMe: '/api/auth/me',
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
  decisionRevise: (id: string) => `/api/decisions/${id}/revise`,
  decisionExplain: (id: string) => `/api/decisions/${id}/explain`,
  decisionAcknowledgements: (id: string) => `/api/decisions/${id}/acknowledgements`,
  programGraph: (id: string) => `/api/programs/${id}/graph`,
  notifications: '/api/notifications',
  notificationTransition: (id: string) => `/api/notifications/${id}/transition`,
  notificationResolve: (id: string) => `/api/notifications/${id}/resolve`,
  notificationView: (id: string) => `/api/notifications/${id}/view`,
  audit: '/api/audit',
  benchmark: '/api/benchmark/run',
  jury: '/api/jury/run',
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

  // Auth
  async login(req: LoginRequest): Promise<LoginResponse> {
    if (isMockMode()) {
      await simulateDelay(150, 300)
      checkMockFailure()
      const cleaned = req.identifier.trim().split('@')[0].toUpperCase()
      const emp = mocks.getMockEmployees().find((e) => e.employee_id.toUpperCase() === cleaned)
      const pass = req.password.trim()
      const validPass = emp && (pass === 'ripple' || pass === 'ripple123' || pass === emp.employee_id.toLowerCase() || pass === `${emp.employee_id.toLowerCase()}@ripple`)
      if (!emp || !validPass) {
        throw new ApiError(401, 'unauthenticated', 'Invalid Employee ID or password')
      }
      return { token: `mock-token-${emp.employee_id}`, user: emp, expires_in: req.remember ? 604800 : 86400 }
    }
    return request<LoginResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(req),
    })
  },

  async getMe(): Promise<Employee> {
    if (isMockMode()) {
      await simulateDelay(80, 150)
      checkMockFailure()
      const emp = mocks.getMockEmployees().find((e) => e.employee_id === currentUserId)
      if (!emp) throw new ApiError(401, 'unauthenticated', 'Not signed in')
      return emp
    }
    return request<Employee>('/api/auth/me')
  },

  async logout(): Promise<{ ok: boolean }> {
    if (isMockMode()) {
      return { ok: true }
    }
    try {
      return await request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' })
    } catch {
      return { ok: true }
    }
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
      return toOrgSummary(mocks.getMockOrgSummary())
    }
    const live = await request<unknown>('/api/org/summary')
    return toOrgSummary(live)
  },

  // P0 - Dashboard
  async getDashboard(): Promise<DashboardCounts> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      return toDashboard(mocks.getMockDashboard())
    }
    const live = await request<unknown>('/api/dashboard')
    return toDashboard(live)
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
      return toInterpretResult(mocks.getMockInterpret(req.text))
    }
    const live = await request<unknown>('/api/decisions/interpret', {
      method: 'POST',
      body: JSON.stringify(req),
    })
    return toInterpretResult(live)
  },

  // P0 - Create Decision
  async createDecision(req: CreateDecisionRequest): Promise<DecisionDetail> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      return toDecisionDetail(mocks.getMockCreateDecision(req, currentUserId || 'E012'), currentClearance)
    }
    const live = await request<unknown>('/api/decisions', {
      method: 'POST',
      body: JSON.stringify(req),
    })
    return toDecisionDetail(live, currentClearance)
  },

  // P0 - List Decisions
  async listDecisions(q?: { status?: string; program_id?: string }): Promise<DecisionSummary[]> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      let list = mocks.getMockDecisions(currentClearance).map((decision) => toDecisionSummary(decision, currentClearance))
      if (q?.status) list = list.filter((d) => d.status === q.status)
      if (q?.program_id) list = list.filter((d) => d.program_id === q.program_id)
      return list
    }
    const params = new URLSearchParams()
    if (q?.status) params.set('status', q.status)
    if (q?.program_id) params.set('program_id', q.program_id)
    const queryString = params.toString() ? `?${params.toString()}` : ''
    const live = await request<unknown[]>(`/api/decisions${queryString}`)
    return live.map((d) => toDecisionSummary(d, currentClearance))
  },

  // P0 - Get Decision
  async getDecision(id: string, options?: { asUser?: string }): Promise<DecisionDetail> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      const viewerClearance = options?.asUser
        ? mocks.getMockEmployees().find((employee) => employee.employee_id === options.asUser)?.clearance ?? currentClearance
        : currentClearance
      return toDecisionDetail(mocks.getMockDecision(id, viewerClearance), viewerClearance)
    }
    const live = await request<unknown>(`/api/decisions/${id}`, { asUser: options?.asUser })
    const viewerClearance = options?.asUser
      ? (await request<Employee[]>('/api/employees')).find((employee) => employee.employee_id === options.asUser)?.clearance ?? currentClearance
      : currentClearance
    return toDecisionDetail(live, viewerClearance)
  },

  // P1 - Preview Decision
  async previewDecision(id: string): Promise<DecisionDetail> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      return toDecisionDetail(mocks.getMockPreviewDecision(id, currentClearance), currentClearance)
    }
    const live = await request<unknown>(`/api/decisions/${id}/preview`)
    return toDecisionDetail(live, currentClearance)
  },

  // P0 - Approve Decision
  async approveDecision(id: string): Promise<DecisionDetail> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      return toDecisionDetail(mocks.getMockApproveDecision(id, currentUserId || 'E012'), currentClearance)
    }
    const live = await request<unknown>(`/api/decisions/${id}/approve`, { method: 'POST' })
    return toDecisionDetail(live, currentClearance)
  },

  // P0 - Process Decision
  async processDecision(id: string): Promise<DecisionDetail> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      return toDecisionDetail(mocks.getMockApproveDecision(id, currentUserId || 'E012'), currentClearance)
    }
    const live = await request<unknown>(`/api/decisions/${id}/process`, { method: 'POST' })
    return toDecisionDetail(live, currentClearance)
  },

  // P0 - Reverse Decision
  async reverseDecision(id: string, text?: string): Promise<DecisionDetail> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      return toDecisionDetail(mocks.getMockDecision('B010', currentClearance), currentClearance)
    }
    const live = await request<unknown>(`/api/decisions/${id}/reverse`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    })
    return toDecisionDetail(live, currentClearance)
  },

  // Delete UI-created / Demo Decision
  async deleteDecision(id: string): Promise<{ ok: boolean; deleted: string }> {
    if (isMockMode()) {
      await simulateDelay(100, 200)
      checkMockFailure()
      return mocks.deleteMockDecision(id)
    }
    return request<{ ok: boolean; deleted: string }>(`/api/decisions/${id}`, {
      method: 'DELETE',
    })
  },

  // P1 - Revise Decision (always 501)
  async reviseDecision(id: string, _body?: unknown): Promise<DecisionDetail> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      throw new ApiError(501, 'not_available_in_mock', 'Revision not implemented in mock mode')
    }
    // Backend always returns 501
    try {
      const live = await request<unknown>(`/api/decisions/${id}/revise`, {
        method: 'POST',
        body: JSON.stringify(_body),
      })
      return toDecisionDetail(live, currentClearance)
    } catch (err) {
      if (err instanceof ApiError && err.status === 501) {
        throw err
      }
      throw new ApiError(501, 'not_implemented', 'Revision endpoint not implemented')
    }
  },

  // P1 - Explain Decision
  async explainDecision(id: string): Promise<ExplainResponse> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      return toExplain(mocks.getMockExplain())
    }
    const live = await request<unknown>(`/api/decisions/${id}/explain`, { method: 'POST' })
    return toExplain(live)
  },

  // P1 - Program Graph
  async getProgramGraph(programId: string): Promise<ProgramGraph> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      return toGraph(mocks.getMockGraph(programId))
    }
    const live = await request<unknown>(`/api/programs/${programId}/graph`)
    return toGraph(live)
  },

  // P0 - List Notifications
  async listNotifications(q?: { mine?: boolean; decision_id?: string; status?: string }): Promise<Notification[]> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      let notifs = mocks.getMockNotifications(q?.mine ?? true, currentUserId).map((notification) => toNotification(notification))
      if (q?.decision_id) notifs = notifs.filter((n) => n.decision_id === q.decision_id)
      if (q?.status) notifs = notifs.filter((n) => n.status === q.status)
      return notifs
    }
    const params = new URLSearchParams()
    if (q?.mine !== undefined) params.set('mine', String(q.mine))
    if (q?.decision_id) params.set('decision_id', q.decision_id)
    if (q?.status) params.set('status', q.status)
    const queryString = params.toString() ? `?${params.toString()}` : ''
    const live = await request<unknown[]>(`/api/notifications${queryString}`)
    return live.map((n) => toNotification(n))
  },

  // P0 - Transition Notification
  async transition(id: string, req: TransitionRequest): Promise<Notification> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      const n = toNotification(mocks.getMockTransition(id, req.to))
      n.status = req.to
      return n
    }
    const live = await request<unknown>(`/api/notifications/${id}/transition`, {
      method: 'POST',
      body: JSON.stringify(req),
    })
    return toNotification(live)
  },

  // P1 - Resolve Notification Review
  async resolveReview(id: string, req: ResolveRequest): Promise<Notification> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      const n = toNotification(mocks.getMockTransition())
      n.status = req.action === 'withdraw' ? 'Withdrawn' : 'Completed'
      return n
    }
    const live = await request<unknown>(`/api/notifications/${id}/resolve`, {
      method: 'POST',
      body: JSON.stringify(req),
    })
    return toNotification(live)
  },

  // Mark notification viewed without changing action status
  async markNotificationViewed(id: string): Promise<Notification> {
    if (isMockMode()) {
      checkMockFailure()
      return toNotification(mocks.getMockMarkViewed(id, currentUserId))
    }
    const live = await request<unknown>(`/api/notifications/${id}/view`, {
      method: 'POST',
    })
    return toNotification(live)
  },

  // P0 - Audit (fixed: no chain param)
  async getAudit(q?: { decision_id?: string; limit?: number }): Promise<AuditEvent[]> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      let list = mocks.getMockAudit(currentClearance).map((event) => toAuditEvent(event))
      if (q?.decision_id) {
        list = list.filter((a) => a.decision_id === q.decision_id)
      }
      if (q?.limit) list = list.slice(0, q.limit)
      return list
    }
    const params = new URLSearchParams()
    if (q?.decision_id) params.set('decision_id', q.decision_id)
    if (q?.limit) params.set('limit', String(q.limit))
    const queryString = params.toString() ? `?${params.toString()}` : ''
    const live = await request<unknown[]>(`/api/audit${queryString}`)
    return live.map((a) => toAuditEvent(a))
  },

  // P0 - Get Acknowledgements
  async getAcknowledgements(id: string, _asOf?: string): Promise<unknown[]> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      throw new ApiError(501, 'not_available_in_mock', 'Acknowledgements not implemented in mock mode')
    }
    // Backend returns list of pending acknowledgements
    const params = new URLSearchParams()
    if (_asOf) params.set('as_of', _asOf)
    const query = params.toString() ? `?${params.toString()}` : ''
    return request<unknown[]>(`/api/decisions/${id}/acknowledgements${query}`)
  },

  // P1 - Run Jury
  async runJury(req: unknown): Promise<unknown> {
    if (isMockMode()) {
      await simulateDelay()
      checkMockFailure()
      throw new ApiError(501, 'not_available_in_mock', 'Jury not implemented in mock mode')
    }
    return request<unknown>('/api/jury/run', {
      method: 'POST',
      body: JSON.stringify(req),
    })
  },

  // P1 - Benchmark
  async runBenchmark(split?: ReplayRequest['split']): Promise<BenchmarkResult> {
    if (isMockMode()) {
      await simulateDelay(500, 1000)
      checkMockFailure()
      return toBenchmark(mocks.getMockBenchmark())
    }
    const live = await request<unknown>('/api/benchmark/run', {
      method: 'POST',
      body: JSON.stringify({ split: split || 'dev' }),
    })
    return toBenchmark(live)
  },
}
