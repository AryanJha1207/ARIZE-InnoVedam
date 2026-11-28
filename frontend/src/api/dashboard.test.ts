import { describe, it, expect, beforeEach } from 'vitest'
import { api, setMockMode, setClientUser } from './client'

describe('Dashboard Metrics & Aggregations', () => {
  beforeEach(() => {
    setMockMode(true)
    setClientUser('E030', 'Confidential')
  })

  it('loads dashboard numbers matching contract specifications', async () => {
    const counts = await api.getDashboard()

    expect(counts).toBeDefined()
    expect(counts.decisions_by_status).toBeDefined()
    expect(counts.actions_by_status).toBeDefined()

    // Sum of decisions
    const totalDecisions = Object.values(counts.decisions_by_status).reduce((a, b) => a + b, 0)
    expect(totalDecisions).toBe(60)
    expect(counts.decisions_by_status.Approved).toBe(48)
    expect(counts.decisions_by_status.Draft).toBe(6)
    expect(counts.decisions_by_status.Reversed).toBe(6)

    // Sum of actions
    const totalActions = Object.values(counts.actions_by_status).reduce((a, b) => a + b, 0)
    expect(totalActions).toBeGreaterThan(0)
    expect(counts.actions_by_status.Pending).toBe(150)
    expect(counts.actions_by_status.Withdrawn).toBe(19)

    // Governance counts
    expect(counts.drafts_held).toBe(6)
    expect(counts.redacted_notifications).toBe(33)
  })

  it('fetches recent decisions list for row 3 display', async () => {
    const decisions = await api.listDecisions()
    expect(decisions.length).toBeGreaterThan(0)
    const recent = decisions.slice(0, 8)
    expect(recent.length).toBe(8)
    expect(recent[0].decision_id).toBeDefined()
  })
})
