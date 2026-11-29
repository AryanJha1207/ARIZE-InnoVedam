export function auditEventDetail(detail: Record<string, unknown>): string | null {
  if (detail.redacted === true) return null
  return JSON.stringify(detail, null, 2)
}
