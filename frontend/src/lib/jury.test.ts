import { describe, expect, it } from 'vitest'
import { parseJuryInput } from './jury'

describe('parseJuryInput', () => {
  it('accepts JSON rows and quoted CSV fields', () => {
    expect(parseJuryInput('[{"decision_id":"D1"}]')).toEqual([{ decision_id: 'D1' }])
    expect(parseJuryInput('decision_id,decision_text\nD1,"Move, then review"')).toEqual([{ decision_id: 'D1', decision_text: 'Move, then review' }])
  })
})
