import React from 'react'
import useSWR from 'swr'
import { preload } from 'swr'
import { NavLink, useLocation } from 'react-router'
import {
  LayoutDashboard,
  FileCog,
  Network,
  Bell,
  ListChecks,
  Users,
  ShieldCheck,
  ClipboardList,
  Settings2,
  ChevronLeft,
  ChevronRight,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useLayout } from '@/context/layout'
import { useSession } from '@/state/user'
import { cn } from '@/lib/cn'
import { ClearanceBadge, RoleBadge } from '@/components/ui'
import { api } from '@/api/client'
import { canSeeAdmin } from '@/lib/roles'

interface NavItem {
  label: string
  to: string
  icon: LucideIcon
  badge?: number
  group?: string
  requiresAdmin?: boolean
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Overview',          to: '/overview',        icon: LayoutDashboard, group: 'main' },
  { label: 'Decisions',         to: '/decisions',       icon: FileCog,         group: 'main' },
  { label: 'Impact Explorer',   to: '/impact-explorer', icon: Network,         group: 'main' },
  { label: 'Notifications',     to: '/notifications',   icon: Bell,            group: 'operations' },
  { label: 'My Tasks',          to: '/my-tasks',        icon: ListChecks,      group: 'operations' },
  { label: 'Employees & Teams', to: '/employees',       icon: Users,           group: 'management' },
  { label: 'Access & Clearance', to: '/access-control', icon: ShieldCheck,     group: 'management' },
  { label: 'Audit History',     to: '/audit-history',   icon: ClipboardList,   group: 'system' },
  { label: 'Settings',          to: '/settings',        icon: Settings2,       group: 'system' },
  { label: 'Admin',             to: '/admin',           icon: ShieldCheck,     group: 'system', requiresAdmin: true },
]

const GROUP_LABELS: Record<string, string> = {
  main:       '',
  operations: 'Operations',
  management: 'Management',
  system:     'System',
}

export const Sidebar: React.FC = () => {
  const { sidebarCollapsed, toggleSidebar, mobileNavOpen, setMobileNavOpen } = useLayout()
  const { user, clearance, isManager, employees, byId, directReports, isConfidential } = useSession()
  const { data: notifications = [] } = useSWR(
    user ? ['notifications', user.employee_id] : null,
    () => api.listNotifications({ mine: true }),
    { refreshInterval: 15000 }
  )
  const { data: dashboard } = useSWR(
    user ? ['dashboard', user.employee_id] : null,
    () => api.getDashboard(),
    { refreshInterval: 15000 }
  )
  const pendingCount = notifications.filter((n) => n.status === 'Pending').length
  const taskCount = notifications.filter((n) => ['Pending', 'Acknowledged', 'InProgress', 'Blocked'].includes(n.status)).length
  const navItemsWithBadges = NAV_ITEMS
    .filter((item) => !item.requiresAdmin || canSeeAdmin({
      user, employees, byId, clearance, isManager, directReports, isConfidential,
    }))
    .map((item) => item.to === '/notifications' ? { ...item, badge: pendingCount + (dashboard?.review_open ?? 0) } : item.to === '/my-tasks' ? { ...item, badge: taskCount } : item)
  const prefetch = (to: string) => {
    if (!user) return
    if (to === '/decisions') void preload(['decisions', user.employee_id], () => api.listDecisions())
    if (to === '/notifications' || to === '/my-tasks') void preload(['notifications', user.employee_id], () => api.listNotifications({ mine: true }))
  }

  // Filter nav items based on role
  return (
    <>
      {/* Mobile backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar panel */}
      <aside
        className={cn(
          'rp-sidebar fixed top-0 left-0 h-screen z-40 flex flex-col',
          'bg-navy-900 border-r border-navy-800/60',
          // Desktop: collapsed/expanded
          sidebarCollapsed ? 'w-[72px]' : 'w-[240px]',
          // Mobile: slide in/out
          'lg:translate-x-0',
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
        )}
        aria-label="Main navigation"
      >
        {/* ── Logo ── */}
        <div
          className={cn(
            'flex items-center h-16 px-4 shrink-0 border-b border-navy-800/60',
            sidebarCollapsed ? 'justify-center' : 'gap-3',
          )}
        >
          {/* Brand icon */}
          <div
            className="shrink-0 w-8 h-8 rounded-lg rp-brand-gradient flex items-center justify-center shadow-md"
            aria-hidden="true"
          >
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <circle cx="9" cy="9" r="2.5" fill="white" />
              <path d="M5 9a4 4 0 0 1 4-4" stroke="white" strokeWidth="1.5" strokeLinecap="round" fill="none" opacity="0.7" />
              <path d="M9 5a4 4 0 0 1 4 4" stroke="white" strokeWidth="1.5" strokeLinecap="round" fill="none" opacity="0.7" />
              <path d="M13 9a4 4 0 0 1-4 4" stroke="white" strokeWidth="1.5" strokeLinecap="round" fill="none" opacity="0.7" />
              <path d="M9 13a4 4 0 0 1-4-4" stroke="white" strokeWidth="1.5" strokeLinecap="round" fill="none" opacity="0.7" />
              <path d="M2.5 9a6.5 6.5 0 0 1 6.5-6.5" stroke="white" strokeWidth="1.2" strokeLinecap="round" fill="none" opacity="0.4" />
              <path d="M9 2.5a6.5 6.5 0 0 1 6.5 6.5" stroke="white" strokeWidth="1.2" strokeLinecap="round" fill="none" opacity="0.4" />
              <path d="M15.5 9a6.5 6.5 0 0 1-6.5 6.5" stroke="white" strokeWidth="1.2" strokeLinecap="round" fill="none" opacity="0.4" />
              <path d="M9 15.5a6.5 6.5 0 0 1-6.5-6.5" stroke="white" strokeWidth="1.2" strokeLinecap="round" fill="none" opacity="0.4" />
            </svg>
          </div>

          {/* Wordmark */}
          {!sidebarCollapsed && (
            <div>
              <span className="text-white font-bold text-[15px] tracking-tight leading-none">
                RIPPLE
              </span>
              <p className="text-navy-400 text-[10px] font-medium tracking-widest uppercase leading-none mt-0.5">
                Intelligence
              </p>
            </div>
          )}

          {/* Mobile close */}
          <button
            className="ml-auto text-navy-400 hover:text-white lg:hidden p-1 rounded"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation"
          >
            <X size={16} />
          </button>
        </div>

        {/* ── Navigation ── */}
        <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-0.5" aria-label="Site navigation">
          <NavItems items={navItemsWithBadges} collapsed={sidebarCollapsed} onNavigate={prefetch} />
        </nav>

        {/* ── Bottom: User profile + collapse toggle ── */}
        <div className="shrink-0 border-t border-navy-800/60 p-2 space-y-1">
          {/* User profile */}
          {user && (
            <div
              className={cn(
                'flex items-center rounded-lg p-2 gap-3 cursor-pointer',
                'hover:bg-navy-800/60 transition-colors duration-150 group',
                sidebarCollapsed && 'justify-center',
              )}
            >
              <Avatar initials={user.employee_id.slice(-2)} size="sm" />
              {!sidebarCollapsed && (
                <div className="flex-1 min-w-0">
                  <p className="text-white text-[13px] font-semibold truncate leading-tight">
                    {user.employee_id}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-navy-400">{user.team}</p>
                  <div className="flex items-center gap-1.5 mt-1">
                    <ClearanceBadge clearance={user.clearance} size="sm" />
                    <RoleBadge role={user.role} size="sm" />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Collapse toggle – desktop only */}
          <button
            onClick={toggleSidebar}
            className={cn(
              'hidden lg:flex items-center w-full rounded-lg p-2 gap-2',
              'text-navy-500 hover:text-white hover:bg-navy-800/60',
              'text-[12px] font-medium transition-colors duration-150',
              sidebarCollapsed ? 'justify-center' : '',
            )}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? (
              <ChevronRight size={15} />
            ) : (
              <>
                <ChevronLeft size={15} />
                <span>Collapse</span>
              </>
            )}
          </button>
        </div>
      </aside>
    </>
  )
}

/* ── Nav items renderer ── */
const NavItems: React.FC<{ items: NavItem[]; collapsed: boolean; onNavigate: (to: string) => void }> = ({ items, collapsed, onNavigate }) => {
  const location = useLocation()
  let lastGroup = ''

  return (
    <>
      {items.map((item) => {
        const showLabel = !collapsed && item.group !== lastGroup && GROUP_LABELS[item.group ?? '']
        if (item.group !== lastGroup) lastGroup = item.group ?? ''

        const isActive =
          item.to === '/overview'
            ? location.pathname === '/overview'
            : location.pathname.startsWith(item.to)

        return (
          <React.Fragment key={item.to}>
            {showLabel && (
              <div className="px-3 pt-4 pb-1.5">
                <span className="text-navy-400 text-[10px] font-semibold uppercase tracking-widest">
                  {GROUP_LABELS[item.group ?? '']}
                </span>
              </div>
            )}

            <NavLink
              to={item.to}
              onMouseEnter={() => onNavigate(item.to)}
              title={collapsed ? item.label : undefined}
              className={cn(
                'flex items-center h-10 rounded-lg transition-all duration-150 group relative',
                collapsed ? 'justify-center px-0' : 'gap-3 px-3',
                isActive
                  ? 'rp-nav-active bg-brand-600/20 text-white'
                  : 'text-navy-300 hover:text-white hover:bg-navy-800/70',
              )}
              aria-current={isActive ? 'page' : undefined}
            >
              <item.icon
                size={18}
                className={cn(
                  'shrink-0 transition-transform duration-150 group-hover:scale-105',
                  isActive ? 'text-brand-300' : 'text-navy-400 group-hover:text-white',
                )}
              />

              {!collapsed && (
                <span className={cn('text-[13.5px] font-medium flex-1 truncate', isActive && 'font-semibold text-white')}>
                  {item.label}
                </span>
              )}

              {/* Badge */}
              {item.badge !== undefined && item.badge > 0 && (
                <span
                  className={cn(
                    'rounded-full text-[10px] font-bold leading-none flex items-center justify-center tabular-nums',
                    collapsed
                      ? 'absolute top-1.5 right-1.5 w-4 h-4 bg-brand-500 text-white'
                      : 'min-w-[20px] h-5 px-1.5 bg-brand-600/30 text-brand-200 shrink-0',
                  )}
                >
                  {item.badge > 99 ? '99+' : item.badge}
                </span>
              )}
            </NavLink>
          </React.Fragment>
        )
      })}
    </>
  )
}

/* ── Inline Avatar (small helper) ── */
const Avatar: React.FC<{ initials: string; size?: 'sm' | 'md' }> = ({ initials, size = 'md' }) => (
  <div
    className={cn(
      'rounded-full rp-brand-gradient flex items-center justify-center shrink-0 font-semibold text-white',
      size === 'sm' ? 'w-7 h-7 text-[11px]' : 'w-9 h-9 text-[13px]',
    )}
    aria-hidden="true"
  >
    {initials}
  </div>
)
