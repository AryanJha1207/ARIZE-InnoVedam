import { describe, it, expect, beforeEach, vi } from 'vitest'
import { api, setClientUser, getClientUserId, ApiError, setMockMode } from './client'

describe('API Client & Mock Mode', () => {
  beforeEach(() => {
    setMockMode(true)
    setClientUser('E030', 'Confidential')
    if (typeof window !== 'undefined' && window.__ripple) {
      window.__ripple.failNext(null)
    }
  })

  it('sets and gets client user', () => {
    expect(getClientUserId()).toBe('E030')
    setClientUser('E012', 'Internal')
    expect(getClientUserId()).toBe('E012')
  })

  it('fetches employees in mock mode', async () => {
    const emps = await api.getEmployees()
    expect(emps).toBeDefined()
    expect(emps.length).toBe(30)
    expect(emps[0].employee_id).toBeDefined()
  })

  it('fetches dashboard counts', async () => {
    const dash = await api.getDashboard()
    expect(dash).toBeDefined()
    expect(dash.decisions_by_status).toBeDefined()
  })

  it('fetches decision list and reflects viewer clearance', async () => {
    setClientUser('E012', 'Internal')
    const listInternal = await api.listDecisions()
    expect(listInternal.length).toBeGreaterThan(0)
    const confDecInternal = listInternal.find((d) => d.visibility === 'Confidential')
    if (confDecInternal) {
      expect(confDecInternal.text).toBe('Confidential decision')
    }

    setClientUser('E030', 'Confidential')
    const listConf = await api.listDecisions()
    const confDecConf = listConf.find((d) => d.visibility === 'Confidential')
    if (confDecConf) {
      expect(confDecConf.text).not.toBe('Confidential decision')
      expect(confDecConf.decider_id).toBe('E030')
    }
  })

  it('handles mock error trigger via window.__ripple.failNext', async () => {
    window.__ripple?.failNext('forbidden')
    await expect(api.getDashboard()).rejects.toThrow(ApiError)

    // Ensure error flag cleared after one failure
    const dash = await api.getDashboard()
    expect(dash).toBeDefined()
  })

  it('transitions notification and updates status in mock response', async () => {
    const res = await api.transition('N0001', { to: 'Acknowledged' })
    expect(res).toBeDefined()
    expect(res.status).toBe('Acknowledged')
  })

  it('sends the backend resolve field as action', async () => {
    setMockMode(false)
    const response = { notification_id: 'N1', decision_id: 'D1', recipient_id: 'E030', kind: 'action', work_ids: [], status: 'Withdrawn', redacted: false, content: {}, supersedes_id: null }
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(response), { status: 200 }))
    await api.resolveReview('N1', { action: 'withdraw', note: 'No longer needed' })
    const request = fetchMock.mock.calls[0][1]
    expect(JSON.parse(String(request?.body))).toEqual({ action: 'withdraw', note: 'No longer needed' })
    fetchMock.mockRestore()
  })

  it('posts jury rows and optional key using the backend request shape', async () => {
    setMockMode(false)
    const result = { results: [], issues: [], csv: '', score: null }
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(result), { status: 200 }))
    try {
      await expect(api.runJury({ rows: [{ decision_id: 'D1' }], key: { D1: {} } })).resolves.toEqual(result)
      expect(fetchMock.mock.calls[0][0]).toContain('/api/jury/run')
      expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'POST', body: JSON.stringify({ rows: [{ decision_id: 'D1' }], key: { D1: {} } }) })
    } finally {
      fetchMock.mockRestore()
    }
  })
})
