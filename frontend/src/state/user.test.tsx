import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { UserProvider, useSession } from './user'
import { api, getClientUserId, setMockMode } from '@/api/client'
import employeesFixture from '@fixtures/employees.json'
import type { Employee } from '@/types'

let container: HTMLDivElement | null = null
let root: ReturnType<typeof createRoot> | null = null
;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const SessionProbe: React.FC = () => {
  const session = useSession()
  return <div><span data-user>{session.user?.employee_id ?? 'none'}</span><span data-count>{session.employees.length}</span><button onClick={() => session.login('E012')}>Login</button><button onClick={session.logout}>Logout</button></div>
}

afterEach(() => {
  vi.restoreAllMocks()
  if (root) act(() => root?.unmount())
  root = null
  container?.remove()
  container = null
  sessionStorage.clear()
})

describe('SessionProvider', () => {
  it('sets X-User on login and clears it on logout', async () => {
    setMockMode(true)
    vi.spyOn(api, 'getEmployees').mockResolvedValue(employeesFixture as Employee[])
    sessionStorage.clear()
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => {
      root?.render(<UserProvider><SessionProbe /></UserProvider>)
      await Promise.resolve()
    })
    expect(container.querySelector('[data-user]')?.textContent).toBe('none')
    expect(container.querySelector('[data-count]')?.textContent).toBe('30')

    await act(async () => { container?.querySelector('button')?.click() })
    expect(getClientUserId()).toBe('E012')
    expect(sessionStorage.getItem('ripple_active_user_id')).toBe('E012')

    await act(async () => { container?.querySelectorAll('button')[1]?.click() })
    expect(getClientUserId()).toBe('')
    expect(sessionStorage.getItem('ripple_active_user_id')).toBeNull()
  })
})
