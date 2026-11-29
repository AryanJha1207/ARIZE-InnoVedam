import React, { useRef, useEffect } from 'react'
import useSWR from 'swr'
import { useLocation, useNavigate } from 'react-router'
import {
  Menu,
  Search,
  Bell,
  HelpCircle,
  ChevronDown,
  User,
  Settings,
  LogOut,
  Zap,
} from 'lucide-react'
import { useLayout } from '@/context/layout'
import { useRippleToast } from '@/context/toast'
import { api } from '@/api/client'
import { useSession } from '@/state/user'
import { ClearanceBadge, RoleBadge } from '@/components/ui'
import { cn } from '@/lib/cn'

const PAGE_TITLES: Record<string, { title: string; breadcrumb: string[] }> = {
  '/overview':        { title: 'Overview',          breadcrumb: ['RIPPLE', 'Overview'] },
  '/decisions':       { title: 'Decisions',          breadcrumb: ['RIPPLE', 'Decisions'] },
  '/impact-explorer': { title: 'Impact Explorer',    breadcrumb: ['RIPPLE', 'Impact Explorer'] },
  '/notifications':   { title: 'Notifications',      breadcrumb: ['RIPPLE', 'Notifications'] },
  '/my-tasks':        { title: 'My Tasks',           breadcrumb: ['RIPPLE', 'My Tasks'] },
  '/employees':       { title: 'Employees & Teams',  breadcrumb: ['RIPPLE', 'Employees & Teams'] },
  '/access-control':  { title: 'Access Control',     breadcrumb: ['RIPPLE', 'Access Control'] },
  '/audit-history':   { title: 'Audit History',      breadcrumb: ['RIPPLE', 'Audit History'] },
  '/settings':        { title: 'Settings',           breadcrumb: ['RIPPLE', 'Settings'] },
  '/admin':           { title: 'Admin & Jury',       breadcrumb: ['RIPPLE', 'Admin & Jury'] },
}

export const TopNav: React.FC = () => {
  const location = useLocation()
  const navigate = useNavigate()
  const { setMobileNavOpen, setNotificationPanelOpen, setSearchOpen, userDropdownOpen, setUserDropdownOpen } =
    useLayout()
  const { info } = useRippleToast()
  const { user, logout } = useSession()
  const { data: notifications = [] } = useSWR(
    user ? ['notifications', user.employee_id] : null,
    () => api.listNotifications({ mine: true }),
    { refreshInterval: 15000 }
  )
  const unreadCount = notifications.filter((n) => n.status === 'Pending').length

  const pageInfo = PAGE_TITLES[location.pathname] ?? { title: 'RIPPLE', breadcrumb: ['RIPPLE'] }
  const dropdownRef = useRef<HTMLDivElement>(null)

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setUserDropdownOpen(false)
      }
    }
    if (userDropdownOpen) document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [userDropdownOpen, setUserDropdownOpen])

  return (
    <header
      className="h-16 flex items-center px-4 sm:px-6 gap-4 bg-white border-b border-ws-200 shrink-0"
      style={{ boxShadow: '0 1px 2px 0 rgb(20 44 58 / 0.04)' }}
    >
      {/* Mobile hamburger */}
      <button
        className="lg:hidden p-2 rounded-lg text-ws-500 hover:text-ws-700 hover:bg-ws-100 transition-colors"
        onClick={() => setMobileNavOpen(true)}
        aria-label="Open navigation"
      >
        <Menu size={20} />
      </button>

      {/* Breadcrumb / Page title */}
      <div className="flex items-center gap-2 min-w-0">
        {pageInfo.breadcrumb.map((crumb, idx) => (
          <React.Fragment key={crumb}>
            {idx > 0 && <span className="text-ws-300 text-sm select-none">/</span>}
            <span
              className={cn(
                'text-sm truncate',
                idx === pageInfo.breadcrumb.length - 1
                  ? 'text-ws-800 font-semibold'
                  : 'text-ws-400 font-medium',
              )}
            >
              {crumb}
            </span>
          </React.Fragment>
        ))}
      </div>

      {/* Spacer */}
      <div className="flex-1" />

      {/* ── Right actions ── */}
      <div className="flex items-center gap-1.5">
        {/* Global search trigger */}
        <button
          onClick={() => setSearchOpen(true)}
          className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg border border-ws-200 text-ws-400 hover:text-ws-600 hover:border-ws-300 hover:bg-ws-50 transition-all duration-150 text-[13px]"
          aria-label="Open search"
        >
          <Search size={14} />
          <span className="hidden md:inline text-ws-400">Search…</span>
          <kbd className="hidden md:inline px-1.5 py-0.5 bg-ws-100 text-ws-500 text-[10px] font-mono rounded border border-ws-200">
            ⌘K
          </kbd>
        </button>

        {/* Search icon (mobile) */}
        <button
          onClick={() => setSearchOpen(true)}
          className="sm:hidden p-2 rounded-lg text-ws-500 hover:text-ws-700 hover:bg-ws-100 transition-colors"
          aria-label="Search"
        >
          <Search size={18} />
        </button>

        {/* Help */}
        <button
          onClick={() => info('Help', 'Documentation and support resources are coming soon.')}
          className="p-2 rounded-lg text-ws-500 hover:text-ws-700 hover:bg-ws-100 transition-colors"
          aria-label="Help"
        >
          <HelpCircle size={18} />
        </button>

        {/* Notifications */}
        <button
          onClick={() => setNotificationPanelOpen(true)}
          className="relative p-2 rounded-lg text-ws-500 hover:text-ws-700 hover:bg-ws-100 transition-colors"
          aria-label={`Notifications (${unreadCount} unread)`}
        >
          <Bell size={18} />
          {unreadCount > 0 && (
            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-brand-500 rounded-full ring-2 ring-white" />
          )}
        </button>

        {/* User dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setUserDropdownOpen(!userDropdownOpen)}
            className={cn(
              'flex items-center gap-2 pl-1.5 pr-2.5 py-1.5 rounded-lg transition-all duration-150',
              userDropdownOpen ? 'bg-ws-100' : 'hover:bg-ws-100',
            )}
            aria-label="User menu"
            aria-expanded={userDropdownOpen}
            aria-haspopup="menu"
          >
            {/* Avatar */}
            <div className="w-8 h-8 rounded-full rp-brand-gradient flex items-center justify-center text-white text-[12px] font-bold shrink-0">
              {user?.employee_id.slice(-2) ?? '??'}
            </div>
            <div className="hidden md:block text-left">
              <p className="text-[13px] font-semibold text-ws-800 leading-tight truncate max-w-[120px]">
                {user?.employee_id}
              </p>
              <p className="text-[11px] text-ws-400 leading-tight truncate max-w-[120px]">
                {user?.team}
              </p>
            </div>
            <ChevronDown
              size={14}
              className={cn('text-ws-400 transition-transform duration-200', userDropdownOpen && 'rotate-180')}
            />
          </button>

          {/* Dropdown menu */}
          {userDropdownOpen && (
            <div
              className="rp-fade-in absolute right-0 top-full mt-2 w-56 bg-white rounded-xl border border-ws-200 shadow-xl z-50 overflow-hidden"
              role="menu"
              aria-label="User menu"
            >
              {/* User info header */}
              <div className="px-4 py-3 border-b border-ws-100">
                <p className="text-[13px] font-semibold text-ws-800">{user?.employee_id}</p>
                <p className="text-[12px] text-ws-400 mt-0.5">{user?.team}</p>
                {user && <div className="mt-2 flex gap-1.5"><RoleBadge role={user.role} size="sm" /><ClearanceBadge clearance={user.clearance} size="sm" /></div>}
              </div>

              {/* Menu items */}
              <div className="py-1.5">
                <DropdownItem
                  icon={User}
                  label="Your Profile"
                  onClick={() => { setUserDropdownOpen(false); navigate('/settings') }}
                />
                <DropdownItem
                  icon={Settings}
                  label="Switch user"
                  onClick={() => { setUserDropdownOpen(false); navigate('/login') }}
                />
                <DropdownItem
                  icon={Zap}
                  label="Keyboard Shortcuts"
                  onClick={() => { setUserDropdownOpen(false); info('Shortcuts', '⌘K to search  ·  ⌘/ for help') }}
                />
              </div>

              <div className="border-t border-ws-100 py-1.5">
                <DropdownItem
                  icon={LogOut}
                  label="Sign out"
                  variant="danger"
                  onClick={() => { setUserDropdownOpen(false); logout(); navigate('/login', { replace: true }) }}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}

interface DropdownItemProps {
  icon: React.FC<{ className?: string; size?: number }>
  label: string
  onClick?: () => void
  href?: string
  variant?: 'default' | 'danger'
}

const DropdownItem: React.FC<DropdownItemProps> = ({ icon: Icon, label, onClick, variant = 'default' }) => (
  <button
    role="menuitem"
    onClick={onClick}
    className={cn(
      'w-full flex items-center gap-3 px-4 py-2 text-[13px] font-medium transition-colors duration-100 text-left',
      variant === 'danger'
        ? 'text-danger-600 hover:bg-danger-50'
        : 'text-ws-700 hover:bg-ws-50',
    )}
  >
    <Icon size={15} className={variant === 'danger' ? 'text-danger-500' : 'text-ws-400'} />
    {label}
  </button>
)
