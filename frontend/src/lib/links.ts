export function decisionHref(decisionId: string): string {
  return `/decisions?decision=${encodeURIComponent(decisionId)}`
}

export function impactHref(decisionId: string, workId?: string): string {
  const params = new URLSearchParams({ decision: decisionId })
  if (workId) params.set('work', workId)
  return `/impact-explorer?${params.toString()}`
}

export function employeeHref(employeeId: string): string {
  return `/employees?emp=${encodeURIComponent(employeeId)}`
}
