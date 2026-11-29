import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react'
import { mutate } from 'swr'
import type { Employee } from '@/types'
import { api, setClientUser } from '@/api/client'
import { deriveSession } from '@/lib/roles'

interface UserContextType {
  user: Employee | null
  employees: Employee[]
  byId: Record<string, Employee>
  clearance: 'Internal' | 'Confidential' | null
  isManager: boolean
  directReports: Employee[]
  isConfidential: boolean
  loading: boolean
  error: Error | null
  login: (id: string) => void
  logout: () => void
}

const UserContext = createContext<UserContextType | null>(null)

const STORAGE_KEY = 'ripple_active_user_id'

export const UserProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [employees, setEmployees] = useState<Employee[]>([])
  const [user, setUser] = useState<Employee | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  // Load employees list on initial mount
  useEffect(() => {
    let mounted = true
    async function load() {
      try {
        const emps = await api.getEmployees()
        if (!mounted) return
        setEmployees(emps)
        let savedId: string | null = null
        try { savedId = sessionStorage.getItem(STORAGE_KEY) } catch { /* Storage may be disabled */ }
        const savedUser = savedId ? emps.find((employee) => employee.employee_id === savedId) : undefined
        if (savedUser) {
          setUser(savedUser)
          setClientUser(savedUser.employee_id, savedUser.clearance)
        } else {
          try { sessionStorage.removeItem(STORAGE_KEY) } catch { /* Storage may be disabled */ }
          setClientUser('', 'Internal')
        }
      } catch (err) {
        console.error('Failed to load employees for UserProvider', err)
        if (mounted) setError(err instanceof Error ? err : new Error('Failed to load employees'))
      } finally {
        if (mounted) setLoading(false)
      }
    }

    load()
    return () => {
      mounted = false
    }
  }, [])

  // Derive session from current user and employees
  const session = useMemo(() => deriveSession(user, employees), [user, employees])

  const login = useCallback(
    (id: string) => {
      const selected = employees.find((e) => e.employee_id === id)
      if (!selected) return

      try {
        sessionStorage.setItem(STORAGE_KEY, id)
      } catch {
        // ignore sessionStorage restrictions
      }

      setUser(selected)
      setClientUser(selected.employee_id, selected.clearance)

      // Clear all SWR cache so one user's data can NEVER flash or show for another
      mutate(() => true, undefined, { revalidate: false })
    },
    [employees]
  )

  const logout = useCallback(() => {
    try {
      sessionStorage.removeItem(STORAGE_KEY)
    } catch {
      // ignore
    }

    setUser(null)
    setClientUser('', 'Internal')

    // Clear all SWR cache
    mutate(() => true, undefined, { revalidate: false })
  }, [])

  useEffect(() => {
    const onLogout = () => logout()
    window.addEventListener('ripple:logout', onLogout)
    return () => window.removeEventListener('ripple:logout', onLogout)
  }, [logout])

  const contextValue = useMemo<UserContextType>(
    () => ({
      user,
      employees,
      byId: session.byId,
      clearance: session.clearance,
      isManager: session.isManager,
      directReports: session.directReports,
      isConfidential: session.isConfidential,
      loading,
      error,
      login,
      logout,
    }),
    [user, employees, session, loading, error, login, logout]
  )

  return (
    <UserContext.Provider value={contextValue}>
      {children}
    </UserContext.Provider>
  )
}

export function useSession(): UserContextType {
  const ctx = useContext(UserContext)
  if (!ctx) {
    throw new Error('useSession must be used within a UserProvider')
  }
  return ctx
}

// Backward compatibility
export function useCurrentUser() {
  const { user, employees, loading, login } = useSession()
  return { user, employees, loading, setUserId: login }
}
