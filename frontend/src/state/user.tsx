import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { mutate } from 'swr'
import type { Employee } from '@/types'
import { api, setClientUser } from '@/api/client'

interface UserContextType {
  user: Employee | null
  employees: Employee[]
  loading: boolean
  setUserId: (id: string) => void
}

const UserContext = createContext<UserContextType | null>(null)

const STORAGE_KEY = 'ripple_active_user_id'

export const UserProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [employees, setEmployees] = useState<Employee[]>([])
  const [user, setUser] = useState<Employee | null>(null)
  const [loading, setLoading] = useState(true)

  // Load employees list on initial mount
  useEffect(() => {
    let mounted = true
    async function load() {
      try {
        const emps = await api.getEmployees()
        if (!mounted) return
        setEmployees(emps)

        // Try reading persisted id from sessionStorage
        let savedId: string | null = null
        try {
          savedId = sessionStorage.getItem(STORAGE_KEY)
        } catch {
          // ignore sessionStorage restrictions
        }

        // Default to E030 if present, else first employee
        let initialUser = emps.find((e) => e.employee_id === savedId)
        if (!initialUser) {
          initialUser = emps.find((e) => e.employee_id === 'E030') || emps[0] || null
        }

        if (initialUser) {
          setUser(initialUser)
          setClientUser(initialUser.employee_id, initialUser.clearance)
        }
      } catch (err) {
        console.error('Failed to load employees for UserProvider', err)
      } finally {
        if (mounted) setLoading(false)
      }
    }

    load()
    return () => {
      mounted = false
    }
  }, [])

  const setUserId = useCallback(
    (id: string) => {
      const selected = employees.find((e) => e.employee_id === id)
      if (!selected) return

      try {
        sessionStorage.setItem(STORAGE_KEY, id)
      } catch {
        // ignore
      }

      setUser(selected)
      setClientUser(selected.employee_id, selected.clearance)

      // Clear all SWR cache so one user's data can NEVER flash or show for another
      mutate(() => true, undefined, { revalidate: false })
    },
    [employees]
  )

  return (
    <UserContext.Provider value={{ user, employees, loading, setUserId }}>
      {children}
    </UserContext.Provider>
  )
}

export function useCurrentUser(): UserContextType {
  const ctx = useContext(UserContext)
  if (!ctx) {
    throw new Error('useCurrentUser must be used within a UserProvider')
  }
  return ctx
}
