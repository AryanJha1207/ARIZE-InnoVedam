import React, { lazy, Suspense } from 'react'
import { createBrowserRouter, Navigate, Outlet } from 'react-router'
import { AppShell } from '@/components/layout/AppShell'
import { SkeletonBlock } from '@/components/common/Loading'
import { useSession } from '@/state/user'
import { adminRedirectTarget, authRedirectTarget, deriveSession } from '@/lib/roles'

// ─── RIPPLE Pages ───────────────────────────────────────────────────
const Overview      = lazy(() => import('@/pages/ripple/Overview'))
const Decisions     = lazy(() => import('@/pages/ripple/Decisions'))
const ImpactExplorer = lazy(() => import('@/pages/ripple/ImpactExplorer'))
const Notifications  = lazy(() => import('@/pages/ripple/Notifications'))
const MyTasks        = lazy(() => import('@/pages/ripple/MyTasks'))
const Employees      = lazy(() => import('@/pages/ripple/Employees'))
const AccessControl  = lazy(() => import('@/pages/ripple/AccessControl'))
const AuditHistory   = lazy(() => import('@/pages/ripple/AuditHistory'))
const Settings       = lazy(() => import('@/pages/ripple/Settings'))
const Login          = lazy(() => import('@/pages/Login'))

const AdminPage          = lazy(() => import('@/pages/Admin'))
const KitShowcase        = lazy(() =>
  import('@/pages/KitShowcase').then((m) => ({ default: m.KitShowcase }))
)

// ─── Fallback skeleton ────────────────────────────────────────────────
const RippleFallback: React.FC = () => (
  <div className="max-w-5xl mx-auto px-6 py-8 space-y-4">
    <SkeletonBlock height={36} className="w-1/3" />
    <SkeletonBlock height={16} className="w-2/3" />
    <SkeletonBlock height={80} />
    <div className="grid grid-cols-3 gap-4">
      <SkeletonBlock height={120} />
      <SkeletonBlock height={120} />
      <SkeletonBlock height={120} />
    </div>
  </div>
)

const PageFallback = () => (
  <div className="p-6 space-y-4 max-w-[1280px] mx-auto">
    <SkeletonBlock height={40} className="w-1/3" />
    <SkeletonBlock height={140} />
    <SkeletonBlock height={300} />
  </div>
)

const wrap = (El: React.ComponentType, legacy = false) => (
  <Suspense fallback={legacy ? <PageFallback /> : <RippleFallback />}>
    <El />
  </Suspense>
)

// Authentication guard - redirects to /login if no user
export const RequireAuth: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useSession()
  if (loading) return <RippleFallback />
  const authRedirect = authRedirectTarget(user, window.location.pathname)
  if (authRedirect) return <Navigate to={authRedirect} replace />
  return children ?? <Outlet />
}

export const RequireAdmin: React.FC = () => {
  const { user, employees } = useSession()
  const target = adminRedirectTarget(deriveSession(user, employees))
  return target ? <Navigate to={target} replace /> : <Outlet />
}

// Role-aware default landing
const DefaultLandingRedirect: React.FC = () => {
  const { user, isManager, isConfidential } = useSession()
  let target = '/overview'

  // Role-aware default: Manager or Confidential → /overview; others → /my-tasks
  if (user) {
    if (isManager || isConfidential) {
      target = '/overview'
    } else {
      target = '/my-tasks'
    }
  }

  // Override with saved preference
  try {
    const raw = localStorage.getItem('ripple_settings_v1')
    if (raw) {
      const parsed = JSON.parse(raw)
      if (typeof parsed?.account?.defaultLandingPage === 'string' && parsed.account.defaultLandingPage.startsWith('/')) {
        target = parsed.account.defaultLandingPage
      }
    }
  } catch {
    // fallback to role-based default
  }
  return <Navigate to={target} replace />
}

export const router = createBrowserRouter([
  { path: '/login', element: wrap(Login) },
  // ── Primary RIPPLE App ─────────────────────────────────────────────
  {
    path: '/',
    element: <RequireAuth><AppShell /></RequireAuth>,
    children: [
      { index: true, element: <DefaultLandingRedirect /> },
      { path: 'overview',       element: wrap(Overview) },
      { path: 'decisions',      element: wrap(Decisions) },
      { path: 'impact-explorer', element: wrap(ImpactExplorer) },
      { path: 'notifications',  element: wrap(Notifications) },
      { path: 'my-tasks',       element: wrap(MyTasks) },
      { path: 'employees',      element: wrap(Employees) },
      { path: 'admin',          element: <RequireAdmin />, children: [{ index: true, element: wrap(AdminPage, true) }] },
      { path: 'access-control', element: wrap(AccessControl) },
      { path: 'audit-history',  element: wrap(AuditHistory) },
      { path: 'settings',       element: wrap(Settings) },
    ],
  },

  // ── Dev tools ────────────────────────────────────────────────────
  ...(import.meta.env.DEV
    ? [{ path: '/__kit', element: <RequireAuth>{wrap(KitShowcase, true)}</RequireAuth> }]
    : []),

  // ── Catch-all ────────────────────────────────────────────────────
  { path: '*', element: <RequireAuth><Navigate to="/overview" replace /></RequireAuth> },
])
