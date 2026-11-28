import { describe, it, expect } from 'vitest'
import { parseTimestamp, formatTimestamp, toIsoString } from './time'

describe('time utilities', () => {
  it('parses space-formatted workbook timestamp "2026-09-22 11:00:00"', () => {
    const d = parseTimestamp('2026-09-22 11:00:00')
    expect(d).not.toBeNull()
    // In IST, 11:00 is 05:30 UTC
    expect(d?.toISOString()).toBe('2026-09-22T05:30:00.000Z')
    expect(formatTimestamp('2026-09-22 11:00:00')).toBe('22 Sep 2026, 11:00 IST')
  })

  it('parses ISO string with +05:30 offset', () => {
    const d = parseTimestamp('2026-09-22T11:00:00+05:30')
    expect(d).not.toBeNull()
    expect(d?.toISOString()).toBe('2026-09-22T05:30:00.000Z')
    expect(formatTimestamp('2026-09-22T11:00:00+05:30')).toBe('22 Sep 2026, 11:00 IST')
  })

  it('handles null/empty gracefully', () => {
    expect(parseTimestamp(null)).toBeNull()
    expect(parseTimestamp('')).toBeNull()
    expect(formatTimestamp(null)).toBe('—')
    expect(toIsoString(null)).toBe('')
  })
})
