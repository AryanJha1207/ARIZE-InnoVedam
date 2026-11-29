import { describe, expect, it } from 'vitest'
import { getActionStatusMeta, getClearanceMeta, getDecisionStatusMeta, getImpactKindMeta, getRoleMeta, getVisibilityMeta } from './status'

describe('status mappings', () => {
  it.each(['Pending', 'Acknowledged', 'InProgress', 'Completed', 'Blocked', 'Withdrawn', 'ReviewRequired'] as const)('maps action status %s', (value) => expect(getActionStatusMeta(value).label).toBeTruthy())
  it.each(['Draft', 'Approved', 'Revised', 'Reversed'] as const)('maps decision status %s', (value) => expect(getDecisionStatusMeta(value).label).toBeTruthy())
  it.each(['Internal', 'Confidential'] as const)('maps visibility %s', (value) => expect(getVisibilityMeta(value).label).toBe(value))
  it.each(['root', 'direct', 'indirect'] as const)('maps impact kind %s', (value) => expect(getImpactKindMeta(value).label).toBeTruthy())
  it.each(['Internal', 'Confidential'] as const)('maps clearance %s', (value) => expect(getClearanceMeta(value).label).toBe(value))
  it.each(['Manager', 'Specialist', 'Associate'] as const)('maps role %s', (value) => expect(getRoleMeta(value).label).toBe(value))
})
