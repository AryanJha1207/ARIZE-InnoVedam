import React, { createContext, useContext, useState, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { X, CheckCircle2, AlertCircle, Info } from 'lucide-react'
import { cn } from '@/lib/cn'

export type ToastType = 'success' | 'error' | 'info'

export interface ToastItem {
  id: string
  type: ToastType
  title: string
  message?: string
  duration?: number
}

interface ToastContextType {
  toast: (item: Omit<ToastItem, 'id'>) => void
  success: (title: string, message?: string) => void
  error: (title: string, message?: string) => void
  info: (title: string, message?: string) => void
}

const ToastContext = createContext<ToastContextType | null>(null)

export const useToast = () => {
  const context = useContext(ToastContext)
  if (!context) {
    throw new Error('useToast must be used within ToastProvider')
  }
  return context
}

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const timersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({})

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
    if (timersRef.current[id]) {
      clearTimeout(timersRef.current[id])
      delete timersRef.current[id]
    }
  }, [])

  const addToast = useCallback(
    (item: Omit<ToastItem, 'id'>) => {
      const id = Math.random().toString(36).slice(2, 9)
      const duration = item.duration ?? 4000
      const newToast: ToastItem = { ...item, id, duration }

      setToasts((prev) => [...prev, newToast])

      if (duration > 0) {
        timersRef.current[id] = setTimeout(() => {
          removeToast(id)
        }, duration)
      }
    },
    [removeToast]
  )

  const success = useCallback((title: string, message?: string) => addToast({ type: 'success', title, message }), [addToast])
  const error = useCallback((title: string, message?: string) => addToast({ type: 'error', title, message }), [addToast])
  const info = useCallback((title: string, message?: string) => addToast({ type: 'info', title, message }), [addToast])

  const pauseToast = (id: string) => {
    if (timersRef.current[id]) {
      clearTimeout(timersRef.current[id])
    }
  }

  const resumeToast = (id: string, duration: number = 2000) => {
    timersRef.current[id] = setTimeout(() => {
      removeToast(id)
    }, duration)
  }

  return (
    <ToastContext.Provider value={{ toast: addToast, success, error, info }}>
      {children}
      {/* Toast viewport */}
      <div
        role="region"
        aria-live="polite"
        aria-label="Notifications"
        className="fixed bottom-4 right-4 z-[9999] flex flex-col gap-2 pointer-events-none max-w-sm w-full"
      >
        <AnimatePresence mode="popLayout">
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 12, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.12 } }}
              transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
              onMouseEnter={() => pauseToast(t.id)}
              onMouseLeave={() => resumeToast(t.id)}
              className={cn(
                'pointer-events-auto flex items-start gap-3 p-3.5 rounded-[8px] border bg-surface shadow-dialog text-ink',
                t.type === 'success' && 'border-[#86EFAC]/60 bg-[#F0FDF4]',
                t.type === 'error' && 'border-[#FCA5A5]/60 bg-[#FEF2F2]',
                t.type === 'info' && 'border-border bg-surface'
              )}
            >
              {t.type === 'success' && <CheckCircle2 className="w-4 h-4 text-[#15653A] shrink-0 mt-0.5" />}
              {t.type === 'error' && <AlertCircle className="w-4 h-4 text-[#991B1B] shrink-0 mt-0.5" />}
              {t.type === 'info' && <Info className="w-4 h-4 text-accent shrink-0 mt-0.5" />}

              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold text-ink leading-tight">{t.title}</div>
                {t.message && <div className="mt-0.5 text-xs text-ink-muted leading-normal">{t.message}</div>}
              </div>

              <button
                type="button"
                onClick={() => removeToast(t.id)}
                className="text-ink-muted hover:text-ink p-1 rounded-[4px] hover:bg-black/5 transition-colors shrink-0"
                aria-label="Dismiss toast"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}
