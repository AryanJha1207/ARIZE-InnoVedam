import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import employeesFixture from '@fixtures/employees.json'
import { api, setMockMode } from '@/api/client'
import type { Employee } from '@/types'
import { UserProvider } from '@/state/user'
import { RequireAdmin, RequireAuth } from './router'

let container: HTMLDivElement | null = null
let root: ReturnType<typeof createRoot> | null = null
;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const Location: React.FC = () => {
  const location = useLocation()
  return <output data-location>{`${location.pathname}${location.search}`}</output>
}

async function renderAt(path: string) {
  window.history.replaceState({}, '', path)
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () => {
    root?.render(<UserProvider><MemoryRouter initialEntries={[path]}><Routes>
      <Route path="/login" element={<Location />} />
      <Route path="/overview" element={<Location />} />
      <Route path="/decisions" element={<RequireAuth><Location /></RequireAuth>} />
      <Route path="/admin" element={<RequireAuth><RequireAdmin /></RequireAuth>} />
    </Routes></MemoryRouter></UserProvider>)
    await Promise.resolve()
  })
}

afterEach(() => {
  vi.restoreAllMocks()
  if (root) act(() => root?.unmount())
  root = null
  container?.remove()
  container = null
  sessionStorage.clear()
  window.history.replaceState({}, '', '/')
})

describe('route guards', () => {
  it('redirects a signed-out session to login with the requested path', async () => {
    setMockMode(true)
    vi.spyOn(api, 'getEmployees').mockResolvedValue(employeesFixture as Employee[])
    await renderAt('/decisions')
    expect(container?.querySelector('[data-location]')?.textContent).toBe('/login?next=%2Fdecisions')
  })

  it('redirects an Internal session away from admin', async () => {
    setMockMode(true)
    vi.spyOn(api, 'getEmployees').mockResolvedValue(employeesFixture as Employee[])
    sessionStorage.setItem('ripple_active_user_id', 'E012')
    await renderAt('/admin')
    expect(container?.querySelector('[data-location]')?.textContent).toBe('/overview')
  })
})
