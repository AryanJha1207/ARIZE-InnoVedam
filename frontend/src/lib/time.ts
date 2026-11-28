/**
 * Safe parser and formatter for timestamps.
 *
 * Workbook timestamps look like "2026-09-22 11:00:00" (space, no offset).
 * Parse them safely by replacing space with T and treating as +05:30.
 * Never use bare new Date(str).
 */

export function parseTimestamp(value: string | Date | null | undefined): Date | null {
  if (!value) return null
  if (value instanceof Date) {
    return isNaN(value.getTime()) ? null : value
  }

  const trimmed = value.trim()
  if (!trimmed) return null

  // If format is "YYYY-MM-DD HH:mm:ss" or "YYYY-MM-DD HH:mm" without offset
  // replace space with T and add +05:30
  if (/^\d{4}-\d{2}-\d{2}\s\d{2}:\d{2}(:\d{2})?$/.test(trimmed)) {
    const isoString = trimmed.replace(' ', 'T') + (trimmed.length === 16 ? ':00+05:30' : '+05:30')
    const d = new Date(isoString)
    return isNaN(d.getTime()) ? null : d
  }

  // If already has ISO format but missing timezone (e.g. "2026-09-22T11:00:00")
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(trimmed)) {
    const isoString = trimmed + (trimmed.length === 16 ? ':00+05:30' : '+05:30')
    const d = new Date(isoString)
    return isNaN(d.getTime()) ? null : d
  }

  // Already has timezone or standard ISO string
  const d = new Date(trimmed)
  return isNaN(d.getTime()) ? null : d
}

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
]

/**
 * Format timestamp as "22 Sep 2026, 11:00 IST"
 */
export function formatTimestamp(value: string | Date | null | undefined): string {
  const d = parseTimestamp(value)
  if (!d) return '—'

  // We want to format in IST (+05:30)
  // Calculate local time for UTC+5:30
  const utc = d.getTime() + (d.getTimezoneOffset() * 60000)
  const istTime = new Date(utc + (3600000 * 5.5))

  const day = istTime.getDate()
  const month = MONTH_NAMES[istTime.getMonth()]
  const year = istTime.getFullYear()
  const hours = String(istTime.getHours()).padStart(2, '0')
  const minutes = String(istTime.getMinutes()).padStart(2, '0')

  return `${day} ${month} ${year}, ${hours}:${minutes} IST`
}

/**
 * Format relative date (e.g. "2d ago", "5h ago", "12m ago")
 * Anchored to the workbook timeline or current time
 */
export function formatRelativeTimestamp(value: string | Date | null | undefined, baseDate?: Date): string {
  const d = parseTimestamp(value)
  if (!d) return '—'

  const anchor = baseDate || new Date()
  const diffMs = anchor.getTime() - d.getTime()
  const diffSec = Math.floor(diffMs / 1000)

  if (diffSec < 60 && diffSec >= 0) return 'just now'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60 && diffMin >= 0) return `${diffMin}m ago`
  const diffHours = Math.floor(diffMin / 60)
  if (diffHours < 24 && diffHours >= 0) return `${diffHours}h ago`
  const diffDays = Math.floor(diffHours / 24)
  if (diffDays < 30 && diffDays >= 0) return `${diffDays}d ago`
  const diffMonths = Math.floor(diffDays / 30)
  if (diffMonths < 12 && diffMonths >= 0) return `${diffMonths}mo ago`

  // For future dates or older dates, return short format "22 Sep"
  const utc = d.getTime() + (d.getTimezoneOffset() * 60000)
  const istTime = new Date(utc + (3600000 * 5.5))
  return `${istTime.getDate()} ${MONTH_NAMES[istTime.getMonth()]}`
}

/**
 * Format date group header: e.g. "22 Sep 2026"
 */
export function formatDateGroup(value: string | Date | null | undefined): string {
  const d = parseTimestamp(value)
  if (!d) return 'Unknown Date'

  const utc = d.getTime() + (d.getTimezoneOffset() * 60000)
  const istTime = new Date(utc + (3600000 * 5.5))

  const day = istTime.getDate()
  const month = MONTH_NAMES[istTime.getMonth()]
  const year = istTime.getFullYear()

  return `${day} ${month} ${year}`
}

/**
 * Returns full ISO string for tooltips
 */
export function toIsoString(value: string | Date | null | undefined): string {
  const d = parseTimestamp(value)
  if (!d) return ''
  return d.toISOString()
}
