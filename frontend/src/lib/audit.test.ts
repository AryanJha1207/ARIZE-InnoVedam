import { describe, expect, it } from 'vitest'
import { auditEventDetail } from './audit'

describe('auditEventDetail', () => {
  it('never serializes details the server marked redacted', () => {
    expect(auditEventDetail({ redacted: true, secret: 'hidden' })).toBeNull()
    expect(auditEventDetail({ event: 'approved' })).toBe('{\n  "event": "approved"\n}')
  })
})
