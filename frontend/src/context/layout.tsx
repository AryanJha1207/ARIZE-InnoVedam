import React, { createContext, useContext, useState, useCallback } from 'react'

interface LayoutContextType {
  sidebarCollapsed: boolean
  toggleSidebar: () => void
  setSidebarCollapsed: (v: boolean) => void

  mobileNavOpen: boolean
  setMobileNavOpen: (v: boolean) => void

  notificationPanelOpen: boolean
  setNotificationPanelOpen: (v: boolean) => void

  searchOpen: boolean
  setSearchOpen: (v: boolean) => void

  userDropdownOpen: boolean
  setUserDropdownOpen: (v: boolean) => void
}

const LayoutContext = createContext<LayoutContextType | null>(null)

export const LayoutProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      const raw = localStorage.getItem('ripple_settings_v1')
      if (raw) {
        const parsed = JSON.parse(raw)
        return Boolean(parsed?.appearance?.sidebarCollapsedDefault)
      }
    } catch {
      // ignore
    }
    return false
  })
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [notificationPanelOpen, setNotificationPanelOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [userDropdownOpen, setUserDropdownOpen] = useState(false)

  const toggleSidebar = useCallback(() => setSidebarCollapsed((v) => !v), [])

  return (
    <LayoutContext.Provider
      value={{
        sidebarCollapsed,
        toggleSidebar,
        setSidebarCollapsed,
        mobileNavOpen,
        setMobileNavOpen,
        notificationPanelOpen,
        setNotificationPanelOpen,
        searchOpen,
        setSearchOpen,
        userDropdownOpen,
        setUserDropdownOpen,
      }}
    >
      {children}
    </LayoutContext.Provider>
  )
}

export function useLayout(): LayoutContextType {
  const ctx = useContext(LayoutContext)
  if (!ctx) throw new Error('useLayout must be used within LayoutProvider')
  return ctx
}
