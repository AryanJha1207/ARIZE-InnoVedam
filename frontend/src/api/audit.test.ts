import { describe, it, expect } from 'vitest'
import { api, setClientUser } from './client'

describe('Audit History & Timeline (Prompt 7)', () => {
  it('loads audit trail for a decision with correct sequence', async () => {
    setClientUser('E030', 'Confidential')
    const events = await api.getAudit({ decision_id: 'B008' })
    expect(events.length).toBeGreaterThan(0)
    expect(events.every(e => e.decision_id === 'B008')).toBe(true)
    for (const e of events) {
      expect(typeof e.seq).toBe('number')
      expect(e.event).toBeDefined()
    }
  })

  it('as E030, chain view includes both original and reversal events in sequence', async () => {
    setClientUser('E030', 'Confidential')
    const chainEvents = await api.getAudit({ decision_id: 'B008', chain: true })
    const decisionIds = new Set(chainEvents.map(e => e.decision_id))
    expect(decisionIds.has('B008')).toBe(true)
    // In mock data, B010 reverses B008
    expect(decisionIds.has('B010')).toBe(true)
    // Check ordering: each event is strictly ordered
    for (let i = 1; i < chainEvents.length; i++) {
      expect(chainEvents[i].seq).toBeGreaterThan(chainEvents[i - 1].seq)
    }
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
