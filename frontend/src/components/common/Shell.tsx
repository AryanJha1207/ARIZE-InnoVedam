import React, { useState, useEffect } from 'react'
import { Outlet, NavLink, useLocation } from 'react-router'
import { motion, AnimatePresence } from 'motion/react'
import {
  LayoutDashboard,
  GitPullRequest,
  Network,
  BellRing,
  ScrollText,
  Settings,
  ShieldAlert,
  AlertTriangle,
} from 'lucide-react'
import { ViewAsSwitcher } from '@/components/common/ViewAsSwitcher'
import { CommandPalette } from '@/components/common/CommandPalette'
import { useCurrentUser } from '@/state/user'
import { useNotifications, useDashboard } from '@/state/hooks'
import { api } from '@/api/client'
import { Button } from '@/components/common/Button'
import { cn } from '@/lib/cn'

// Minimalist geometric ripple SVG icon
const RippleLogo: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={cn('w-5 h-5 text-ink shrink-0', className)}
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="3" />
    <path d="M7.05 7.05a7 7 0 0 0 0 9.9" />
    <path d="M16.95 7.05a7 7 0 0 1 0 9.9" />
    <path d="M3.5 3.5a12 12 0 0 0 0 17" />
    <path d="M20.5 3.5a12 12 0 0 1 0 17" />
  </svg>
)

interface NavItem {
  name: string
  to: string
  icon: React.ComponentType<{ className?: string }>
  badge?: number | null
}

export const Shell: React.FC = () => {
  const { user } = useCurrentUser()
  const location = useLocation()
  const { data: notifications } = useNotifications({ mine: true })
  const { data: dashboard } = useDashboard()

  const [healthOk, setHealthOk] = useState(true)
  const [checkingHealth, setCheckingHealth] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)

  // Listen for ⌘K or Ctrl+K to open Command Palette
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  // Track most recently viewed decision for Impact link
  const [lastDecisionId, setLastDecisionId] = useState<string | null>(null)

  useEffect(() => {
    // If user is visiting /decisions/:id, record it
    const match = location.pathname.match(/\/decisions\/([A-Za-z0-9_-]+)/)
    if (match && match[1]) {
      setLastDecisionId(match[1])
    }
  }, [location.pathname])

  // Count pending actions for viewer
  const pendingActionsCount = notifications
    ? notifications.filter((n) => n.status === 'Pending').length
    : null

  // Count open review items
  const openReviewsCount = dashboard ? dashboard.review_open : null

  const checkApiHealth = async () => {
    setCheckingHealth(true)
    try {
      await api.getHealth()
      setHealthOk(true)
    } catch {
      setHealthOk(false)
    } finally {
      setCheckingHealth(false)
    }
  }

  useEffect(() => {
    checkApiHealth()
  }, [])

  const mainNavItems: NavItem[] = [
    { name: 'Dashboard', to: '/', icon: LayoutDashboard },
    { name: 'Decisions', to: '/decisions', icon: GitPullRequest, badge: openReviewsCount },
    {
      name: 'Impact',
      to: lastDecisionId ? `/impact/${lastDecisionId}` : '/impact',
      icon: Network,
    },
    { name: 'Actions', to: '/actions', icon: BellRing, badge: pendingActionsCount },
    { name: 'Audit', to: '/audit', icon: ScrollText },
  ]

  const isInternal = user?.clearance === 'Internal'

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col font-sans selection:bg-accent-subtle selection:text-accent">
      {/* Skip-to-content link for accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 px-3 py-1.5 bg-accent text-white text-xs font-medium rounded-[4px]"
      >
        Skip to main content
      </a>

      {/* Persistent Health Error Banner when non-mock API is unreachable */}
      {!healthOk && (
        <div
          role="status"
          className="bg-[#FEF2F2] border-b border-[#FCA5A5] px-4 py-2 text-xs text-[#991B1B] flex items-center justify-between"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0" />
            <span>
              Can't reach the API at {import.meta.env.VITE_API_URL || 'http://localhost:8000'}. Switch to
              mock mode with <code className="font-mono bg-white/70 px-1 py-0.5 rounded">VITE_USE_MOCKS=1</code>.
            </span>
          </div>
          <Button
            size="sm"
            variant="secondary"
            loading={checkingHealth}
            onClick={checkApiHealth}
            className="h-6 text-[11px] border-[#FCA5A5] text-[#991B1B]"
          >
            Retry Connection
          </Button>
        </div>
      )}

      {/* Internal Clearance Informational Banner */}
      {isInternal && (
        <div className="bg-canvas border-b border-border/80 px-4 py-1.5 text-xs text-ink-muted flex items-center justify-center gap-2">
          <ShieldAlert className="w-3.5 h-3.5 text-ink-muted shrink-0" />
          <span>Viewing with Internal clearance. Confidential decisions appear in restricted form.</span>
        </div>
      )}

      <div className="flex flex-1 min-h-0">
        {/* Left Sidebar: 232px -> 56px on small screens */}
        <nav
          aria-label="Main Navigation"
          className="w-14 min-[1100px]:w-[232px] shrink-0 bg-surface border-r border-border flex flex-col justify-between py-4 px-2 select-none"
        >
          {/* Top Brand / Logo */}
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 px-2 py-1">
              <RippleLogo />
              <div className="hidden min-[1100px]:flex flex-col">
                <span className="font-semibold text-sm tracking-tight text-ink">Ripple</span>
                <span className="text-[10px] text-ink-muted tracking-wide -mt-0.5">INTELLIGENCE</span>
              </div>
            </div>

            {/* Navigation links */}
            <div className="space-y-1 pt-2">
              {mainNavItems.map((item) => {
                const isActive =
                  item.to === '/'
                    ? location.pathname === '/'
                    : location.pathname.startsWith(item.to)

                return (
                  <NavLink
                    key={item.name}
                    to={item.to}
                    className={cn(
                      'relative flex items-center gap-3 px-2.5 py-2 rounded-[6px] text-xs font-medium transition-colors duration-120 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                      isActive
                        ? 'text-ink font-semibold'
                        : 'text-ink-muted hover:text-ink hover:bg-canvas'
                    )}
                  >
                    {/* Active sliding indicator */}
                    {isActive && (
                      <motion.div
                        layoutId="nav-active-pill"
                        className="absolute inset-0 bg-canvas rounded-[6px]"
                        style={{ zIndex: 0 }}
                        transition={{ type: 'spring', stiffness: 420, damping: 38 }}
                      />
                    )}
                    {isActive && (
                      <motion.div
                        layoutId="nav-active-bar"
                        className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] bg-accent rounded-r"
                        style={{ zIndex: 1 }}
                        transition={{ type: 'spring', stiffness: 420, damping: 38 }}
                      />
                    )}

                    <div className="relative z-10 flex items-center gap-3 w-full">
                      <item.icon className="w-4 h-4 shrink-0" />
                      <span className="hidden min-[1100px]:inline truncate">{item.name}</span>

                      {/* Badge if count > 0 */}
                      {item.badge !== undefined && item.badge !== null && item.badge > 0 && (
                        <AnimatePresence>
                          <motion.span
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="hidden min-[1100px]:inline-flex ml-auto px-1.5 py-0.2 rounded-full text-[10px] font-mono font-semibold bg-accent-subtle text-accent num"
                          >
                            {item.badge}
                          </motion.span>
                        </AnimatePresence>
                      )}
                    </div>
                  </NavLink>
                )
              })}
            </div>
          </div>

          {/* Bottom Nav: Admin */}
          <div className="space-y-1 pt-4 border-t border-border/80">
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                cn(
                  'relative flex items-center gap-3 px-2.5 py-2 rounded-[6px] text-xs font-medium transition-colors duration-120 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                  isActive
                    ? 'text-ink font-semibold bg-canvas'
                    : 'text-ink-muted hover:text-ink hover:bg-canvas'
                )
              }
            >
              <Settings className="w-4 h-4 shrink-0" />
              <span className="hidden min-[1100px]:inline truncate">Admin & Replay</span>
            </NavLink>
          </div>
        </nav>

        {/* Right side: Top Bar + Page Container */}
        <div className="flex-1 flex flex-col min-w-0 bg-canvas overflow-y-auto">
          {/* Top Bar */}
          <header className="h-14 border-b border-border bg-surface px-6 flex items-center justify-between shrink-0">
            {/* Breadcrumb / Page context slot */}
            <div className="flex items-center gap-2 text-xs font-medium text-ink-muted">
              <span>Ripple</span>
              <span className="text-border">/</span>
              <span className="text-ink font-semibold capitalize">
                {location.pathname === '/'
                  ? 'Dashboard'
                  : location.pathname.split('/')[1] || 'Dashboard'}
              </span>
            </div>

            {/* View As Switcher on top right */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="hidden sm:flex items-center gap-2 px-2.5 py-1 text-xs text-ink-muted bg-canvas hover:text-ink hover:bg-canvas/80 border border-hairline rounded-md transition-colors"
                aria-label="Open Command Palette"
              >
                <span>Search or jump...</span>
                <kbd className="font-mono text-[10px] bg-surface px-1 py-0.5 rounded border border-hairline">⌘K</kbd>
              </button>
              <ViewAsSwitcher />
            </div>
          </header>

          {/* Global Command Palette */}
          <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />

          {/* Main Content Area */}
          <main id="main-content" className="flex-1">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  )
}
