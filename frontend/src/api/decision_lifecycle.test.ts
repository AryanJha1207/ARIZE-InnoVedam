import { describe, it, expect, beforeEach } from 'vitest'
import { api, setMockMode, setClientUser } from './client'

describe('Decision Detail Lifecycle & Authorization', () => {
  beforeEach(() => {
    setMockMode(true)
    setClientUser('E030', 'Confidential')
  })

  it('fetches draft decision detail showing zero notifications and preview capability', async () => {
    const preview = await api.previewDecision('D001')
    expect(preview).toBeDefined()
    expect(preview.decision.status).toBe('Draft')
    expect(preview.impact.length).toBeGreaterThan(0)
    expect(preview.recipients.length).toBe(0)
    expect(preview.notifications.length).toBe(0)
    expect(preview.note).toBeNull()
  })

  it('approves a decision and returns committed impact and notifications', async () => {
    const approved = await api.approveDecision('B008')
    expect(approved).toBeDefined()
    expect(approved.impact.length).toBeGreaterThan(0)
    expect(approved.recipients.length).toBeGreaterThan(0)
  })

  it('reverses an approved decision producing reversal decision and reconciling actions', async () => {
    const reversal = await api.reverseDecision('B008', 'Correction needed')
    expect(reversal).toBeDefined()
    expect(reversal.decision.decision_type).toBe('Reverse')
    expect(reversal.decision.status).toBe('Approved')
  })

  it('returns plain-language explanation strictly from permitted scope', async () => {
    const exp = await api.explainDecision('B008')
    expect(exp).toBeDefined()
    expect(exp.text).toContain('B008')
    expect(exp.decision_id).toBe('B008')
    expect(exp.reasons?.length).toBeGreaterThan(0)
    expect(exp.source).toBeUndefined()
  })

  it('restricts confidential content when viewer has Internal clearance (E012 on B008)', async () => {
    setClientUser('E012', 'Internal')
    const restricted = await api.getDecision('B008')

    expect(restricted.decision.decision_text).toBe('Confidential decision')
    expect(restricted.decision.decider_id).toBe('REDACTED')
    expect(restricted.decision.root_work_id).toBe('REDACTED')
    // Impact contains only items owned by E012
    expect(restricted.impact.every((item) => item.owner_id === 'E012')).toBe(true)
    expect(restricted.note).toContain('Restricted view')
  })
})
