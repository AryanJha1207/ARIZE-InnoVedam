import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
} from 'react'
import { CheckCircle, XCircle, AlertTriangle, Info, X, type LucideIcon } from 'lucide-react'

export type ToastVariant = 'success' | 'error' | 'warning' | 'info'

export interface Toast {
  id: string
  variant: ToastVariant
  title: string
  message?: string
  duration?: number
}

interface ToastContextType {
  toasts: Toast[]
  success: (title: string, message?: string) => void
  error: (title: string, message?: string) => void
  warning: (title: string, message?: string) => void
  info: (title: string, message?: string) => void
  dismiss: (id: string) => void
}

const ToastContext = createContext<ToastContextType | null>(null)

export const RippleToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<Toast[]>([])

  const add = useCallback((variant: ToastVariant, title: string, message?: string, duration = 4000) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2)}`
    setToasts((prev) => [...prev, { id, variant, title, message, duration }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, duration)
  }, [])

  const success = useCallback((title: string, message?: string) => add('success', title, message), [add])
  const error = useCallback((title: string, message?: string) => add('error', title, message), [add])
  const warning = useCallback((title: string, message?: string) => add('warning', title, message), [add])
  const info = useCallback((title: string, message?: string) => add('info', title, message), [add])
  const dismiss = useCallback((id: string) => setToasts((prev) => prev.filter((t) => t.id !== id)), [])

  useEffect(() => {
    const handleApiError = (event: Event) => {
      const detail = (event as CustomEvent<{ status?: number; code?: string; message?: string }>).detail
      error(detail?.status ? `API error ${detail.status}` : 'API unavailable', detail?.message ?? detail?.code)
    }
    window.addEventListener('ripple:api-error', handleApiError)
    return () => window.removeEventListener('ripple:api-error', handleApiError)
  }, [error])

  return (
    <ToastContext.Provider value={{ toasts, success, error, warning, info, dismiss }}>
      {children}
      <ToastContainer />
    </ToastContext.Provider>
  )
}

export function useRippleToast(): ToastContextType {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useRippleToast must be used within RippleToastProvider')
  return ctx
}

const variantConfig: Record<
  ToastVariant,
  { bg: string; border: string; iconColor: string; Icon: LucideIcon }
> = {
  success: {
    bg: '#f0fdf4',
    border: '#86efac',
    iconColor: '#16a34a',
    Icon: CheckCircle,
  },
  error: {
    bg: '#fef2f2',
    border: '#fca5a5',
    iconColor: '#dc2626',
    Icon: XCircle,
  },
  warning: {
    bg: '#fffbeb',
    border: '#fcd34d',
    iconColor: '#d97706',
    Icon: AlertTriangle,
  },
  info: {
    bg: '#eff6ff',
    border: '#93c5fd',
    iconColor: '#2563eb',
    Icon: Info,
  },
}

const ToastContainer: React.FC = () => {
  const { toasts, dismiss } = useRippleToast()

  if (toasts.length === 0) return null

  return (
    <div
      style={{
        position: 'fixed',
        bottom: '24px',
        right: '24px',
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        maxWidth: '380px',
        width: '100%',
      }}
      aria-live="polite"
      aria-label="Notifications"
    >
      {toasts.map((toast) => {
        const cfg = variantConfig[toast.variant]
        return (
          <div
            key={toast.id}
            className="rp-toast-in"
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '12px',
              padding: '14px 16px',
              background: cfg.bg,
              border: `1px solid ${cfg.border}`,
              borderRadius: '10px',
              boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.09), 0 4px 6px -4px rgb(0 0 0 / 0.09)',
              fontFamily: '"InterVariable", "Inter", sans-serif',
            }}
          >
            <cfg.Icon
              className="shrink-0 mt-0.5"
              style={{ width: 18, height: 18, color: cfg.iconColor } as React.CSSProperties}
            />
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a', lineHeight: '20px', margin: 0 }}>
                {toast.title}
              </p>
              {toast.message && (
                <p style={{ fontSize: '13px', color: '#475569', lineHeight: '18px', marginTop: '2px', margin: 0 }}>
                  {toast.message}
                </p>
              )}
            </div>
            <button
              onClick={() => dismiss(toast.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 24,
                height: 24,
                border: 'none',
                background: 'transparent',
                cursor: 'pointer',
                color: '#94a3b8',
                borderRadius: '4px',
                flexShrink: 0,
              }}
              aria-label="Dismiss"
            >
              <X size={14} />
            </button>
          </div>
        )
      })}
    </div>
  )
}
