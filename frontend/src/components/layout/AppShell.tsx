import React from 'react'
import { Outlet } from 'react-router'
import { LayoutProvider, useLayout } from '@/context/layout'
import { RippleToastProvider } from '@/context/toast'
import { RippleSettingsProvider } from '@/context/settings'
import { RippleStoreProvider } from '@/context/rippleStore'
import { Sidebar } from './Sidebar'
import { TopNav } from './TopNav'
import { NotificationPanel } from './NotificationPanel'
import { SearchOverlay } from './SearchOverlay'
import { cn } from '@/lib/cn'

/* Inner layout – uses layout context */
const AppLayout: React.FC = () => {
  const { sidebarCollapsed } = useLayout()

  return (
    <div className="ripple-shell flex h-screen bg-ws-50 overflow-hidden">
      {/* Sidebar */}
      <Sidebar />

      {/* Main content — shifts with sidebar width */}
      <div
        className={cn(
          'flex-1 flex flex-col min-w-0 overflow-hidden transition-all duration-[250ms] ease-[cubic-bezier(0.4,0,0.2,1)]',
          // Desktop offset
          sidebarCollapsed ? 'lg:ml-[72px]' : 'lg:ml-[240px]',
          // Mobile has no offset (sidebar is overlay)
          'ml-0',
        )}
      >
        {/* Top navigation bar */}
        <TopNav />

        {/* Page content */}
        <main
          id="main-content"
          className="flex-1 overflow-y-auto"
          tabIndex={-1}
          aria-label="Page content"
        >
          <Outlet />
        </main>
      </div>

      {/* Overlay panels */}
      <NotificationPanel />
      <SearchOverlay />
    </div>
  )
}

/* Exported shell – wraps with providers */
export const AppShell: React.FC = () => (
  <RippleSettingsProvider>
    <RippleStoreProvider>
      <RippleToastProvider>
        <LayoutProvider>
          <AppLayout />
        </LayoutProvider>
      </RippleToastProvider>
    </RippleStoreProvider>
  </RippleSettingsProvider>
)
