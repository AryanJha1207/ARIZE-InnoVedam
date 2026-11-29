export function parseJuryInput(input: string): Record<string, unknown>[] {
  const trimmed = input.trim()
  if (!trimmed) throw new Error('Enter decision rows as JSON or CSV.')
  if (trimmed.startsWith('[')) {
    const parsed: unknown = JSON.parse(trimmed)
    if (!Array.isArray(parsed) || parsed.some((row) => typeof row !== 'object' || row === null || Array.isArray(row))) {
      throw new Error('JSON input must be an array of decision objects.')
    }
    return parsed as Record<string, unknown>[]
  }

  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < trimmed.length; i++) {
    const char = trimmed[i]
    if (quoted) {
      if (char === '"' && trimmed[i + 1] === '"') { field += '"'; i++ }
      else if (char === '"') quoted = false
      else field += char
    } else if (char === '"' && field.length === 0) quoted = true
    else if (char === ',') { row.push(field); field = '' }
    else if (char === '\n' || char === '\r') {
      row.push(field); field = ''
      if (row.some((cell) => cell.length > 0)) rows.push(row)
      row = []
      if (char === '\r' && trimmed[i + 1] === '\n') i++
    } else field += char
  }
  if (quoted) throw new Error('CSV contains an unclosed quoted field.')
  row.push(field)
  if (row.some((cell) => cell.length > 0)) rows.push(row)
  const headers = rows.shift()?.map((header) => header.trim()) ?? []
  if (!headers.length || headers.some((header) => !header)) throw new Error('CSV must start with named columns.')
  return rows.map((values) => Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ''])))
}
