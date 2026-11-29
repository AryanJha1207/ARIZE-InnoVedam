import React from 'react'
import useSWR from 'swr'
import { Outlet, useLocation } from 'react-router'
import { LayoutProvider, useLayout } from '@/context/layout'
import { RippleToastProvider } from '@/context/toast'
import { RippleSettingsProvider } from '@/context/settings'
import { RippleStoreProvider } from '@/context/rippleStore'
import { BrandIntro, PageTransition } from '@/components/ui/Motion'
import { Sidebar } from './Sidebar'
import { TopNav } from './TopNav'
import { NotificationPanel } from './NotificationPanel'
import { SearchOverlay } from './SearchOverlay'
import { cn } from '@/lib/cn'
import { api } from '@/api/client'
import { ErrorBanner } from '@/components/common'

/* Inner layout – uses layout context */
const AppLayout: React.FC = () => {
  const { sidebarCollapsed } = useLayout()
  const location = useLocation()
  const { error: healthError, mutate: retryHealth } = useSWR('api-health', () => api.getHealth(), { refreshInterval: 30000 })

  return (
    <div className="ripple-shell flex h-screen bg-ws-50 overflow-hidden">
      <BrandIntro />

      {/* Sidebar */}
      <Sidebar />

      {/* Main content — shifts with sidebar width */}
      <div
        className={cn(
          'flex-1 flex flex-col min-w-0 overflow-hidden transition-all duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)]',
          // Desktop offset
          sidebarCollapsed ? 'lg:ml-[72px]' : 'lg:ml-[240px]',
          // Mobile has no offset (sidebar is overlay)
          'ml-0',
        )}
      >
        {/* Top navigation bar */}
        <TopNav />

        {healthError && <div className="px-4 pt-3"><ErrorBanner error={healthError} onRetry={() => retryHealth()} /></div>}

        {/* Page content */}
        <main
          id="main-content"
          className="flex-1 overflow-y-auto overflow-x-hidden"
          tabIndex={-1}
          aria-label="Page content"
        >
          <PageTransition routeKey={location.pathname}>
            <Outlet />
          </PageTransition>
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
