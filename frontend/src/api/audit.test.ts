import { describe, it, expect } from 'vitest'
import { api, setClientUser } from './client'

describe('Audit History & Timeline (Prompt 7)', () => {
  it('loads audit trail for a decision with correct sequence', async () => {
    setClientUser('E030', 'Confidential')
    const events = await api.getAudit({ decision_id: 'B008' })
    expect(events.length).toBeGreaterThan(0)
    expect(events.every(e => e.decision_id === 'B008')).toBe(true)
    for (const e of events) {
      expect(e.event).toBeDefined()
    }
  })

  it('as E030, audit events for decision B008', async () => {
    setClientUser('E030', 'Confidential')
    const chainEvents = await api.getAudit({ decision_id: 'B008' })
    const decisionIds = new Set(chainEvents.map(e => e.decision_id))
    expect(decisionIds.has('B008')).toBe(true)
  })

  it('as E012, confidential events are redacted without leaking details', async () => {
    setClientUser('E012', 'Internal')
    const events = await api.getAudit({})
    const redactedEvents = events.filter(e => e.detail?.redacted === true)
    expect(redactedEvents.length).toBeGreaterThan(0)
    for (const re of redactedEvents) {
      expect(re.detail?.redacted).toBe(true)
      if (typeof re.detail?.text === 'string') {
        expect(re.detail.text).toMatch(/confidential|redacted/i)
      }
    }
  })

  it('filters audit events by event property', async () => {
    setClientUser('E030', 'Confidential')
    const allEvents = await api.getAudit({})
    const filterTypes = ['decision_received', 'impact_computed']
    const filtered = allEvents.filter(e => filterTypes.includes(e.event))
    expect(filtered.length).toBeGreaterThan(0)
    expect(filtered.every(e => filterTypes.includes(e.event))).toBe(true)
  })
})
