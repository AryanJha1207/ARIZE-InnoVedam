import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { SWRConfig } from 'swr'
import { afterEach, describe, expect, it, vi } from 'vitest'
import employeesFixture from '@fixtures/employees.json'
import { api, setMockMode } from '@/api/client'
import type { Employee } from '@/types'
import { UserProvider } from '@/state/user'
import { RippleToastProvider } from '@/context/toast'
import AdminPage from './index'

let container: HTMLDivElement | null = null
let root: ReturnType<typeof createRoot> | null = null
;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

afterEach(() => {
  vi.restoreAllMocks()
  if (root) act(() => root?.unmount())
  root = null
  container?.remove()
  container = null
  sessionStorage.clear()
})

describe('Admin destructive action confirmation', () => {
  it('does not call reset before the typed confirmation is accepted', async () => {
    setMockMode(true)
    sessionStorage.setItem('ripple_active_user_id', 'E001')
    vi.spyOn(api, 'getEmployees').mockResolvedValue(employeesFixture as Employee[])
    const reset = vi.spyOn(api, 'reset').mockResolvedValue({ ok: true })
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)

    await act(async () => {
      root?.render(<SWRConfig value={{ provider: () => new Map() }}><UserProvider><RippleToastProvider><AdminPage /></RippleToastProvider></UserProvider></SWRConfig>)
      await Promise.resolve()
    })
    await act(async () => { [...(container?.querySelectorAll('button') ?? [])].find((button) => button.textContent?.includes('Reset…'))?.click() })

    expect(container.querySelector('[role="dialog"]')).not.toBeNull()
    expect([...container.querySelectorAll('button')].find((button) => button.textContent?.trim() === 'Confirm')?.disabled).toBe(true)
    expect(reset).not.toHaveBeenCalled()
  })
})
