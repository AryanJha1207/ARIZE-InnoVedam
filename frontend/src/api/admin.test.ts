import { describe, it, expect } from 'vitest'
import { api, setClientUser } from './client'

describe('Admin Operations & Benchmark (Prompt 8)', () => {
  it('imports bundled workbook and returns initialized counts and issue reports', async () => {
    setClientUser('E030', 'Confidential')
    const res = await api.importWorkbook()
    expect(res.ok).toBe(true)
    expect(res.counts.employees).toBe(30)
    expect(res.counts.work_items).toBe(120)
    expect(res.counts.decisions).toBe(60)
    expect(Array.isArray(res.issues)).toBe(true)
  })

  it('replays workbook decisions sequentially', async () => {
    setClientUser('E030', 'Confidential')
    const res = await api.replay('dev')
    expect(res.processed).toBe(54)
    expect(res.held_drafts).toBe(6)
  })

  it('runs ground truth benchmark and returns precision/recall/F1 metrics', async () => {
    setClientUser('E030', 'Confidential')
    const res = await api.runBenchmark('dev')
    expect(res.split).toBe('holdout') // Fixture example mock
    expect(res.decisions).toBeGreaterThan(0)
    expect(res.affected_work.f1).toBeGreaterThanOrEqual(0)
    expect(res.recipients.f1).toBeGreaterThanOrEqual(0)
    expect(res.redaction_correct).toBeGreaterThanOrEqual(0)
    expect(res.action_status_correct).toBeGreaterThanOrEqual(0)
  })

  it('resets mutable state preserving baseline', async () => {
    setClientUser('E030', 'Confidential')
    const res = await api.reset()
    expect(res.ok).toBe(true)
  })
})
