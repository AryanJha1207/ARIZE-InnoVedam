import { describe, it, expect, beforeEach } from 'vitest'
import { api, setMockMode, setClientUser } from './client'

describe('Decision Intake & Interpretation Flow', () => {
  beforeEach(() => {
    setMockMode(true)
    setClientUser('E030', 'Confidential')
  })

  it('interprets templated decision text with high confidence (Step 1 demo path)', async () => {
    const text = 'Suspend: Security review for program 08; move milestone by 5 working days.'
    const result = await api.interpret({ text, visibility: 'Confidential' })

    expect(result.status).toBe('ok')
    expect(result.interpretation.decision_type).toBe('Suspend')
    expect(result.interpretation.program_id).toBe('P008')
    expect(result.interpretation.deliverable).toBe('Security review')
    expect(result.interpretation.source).toBe('template')
    expect(result.interpretation.confidence).toBe(1.0)
    expect(result.questions.length).toBe(0)
  })

  it('returns needs_clarification for ambiguous free text ("push it by a week")', async () => {
    const text = 'push it by a week'
    const result = await api.interpret({ text, visibility: 'Internal' })

    expect(result.status).toBe('needs_clarification')
    expect(result.interpretation.missing).toContain('program_id')
    expect(result.interpretation.missing).toContain('deliverable')
    expect(result.questions.length).toBeGreaterThan(0)
  })

  it('creates Draft decision with structured overrides and produces 0 actions', async () => {
    const req = {
      text: 'push it by a week',
      visibility: 'Internal' as const,
      program_id: 'P009',
      root_work_id: 'W081',
      decision_type: 'Reschedule' as const,
    }

    const res = await api.createDecision(req)
    expect(res.decision.status).toBe('Draft')
    expect(res.decision.program_id).toBe('P009')
    expect(res.impact.length).toBe(0)
    expect(res.notifications.length).toBe(0)
    expect(res.note).toContain('Draft: no impact analysis or notifications were created.')
  })
})
