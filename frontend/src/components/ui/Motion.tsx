import React, { useEffect, useState } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'motion/react'

export const RIPPLE_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1]

export const RIPPLE_SPRING = {
  type: 'spring' as const,
  stiffness: 360,
  damping: 32,
}

/* ── Smooth Page Transition ── */
export const PageTransition: React.FC<{
  routeKey: string
  children: React.ReactNode
}> = ({ routeKey, children }) => {
  const prefersReduced = useReducedMotion()

  if (prefersReduced) {
    return <>{children}</>
  }

  return (
    <motion.div
      key={routeKey}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: RIPPLE_EASE }}
      className="min-h-full"
    >
      {children}
    </motion.div>
  )
}

/* ── Animated Number Counter for KPIs ── */
export const AnimatedNumber: React.FC<{
  value: number | string
  duration?: number
}> = ({ value, duration = 450 }) => {
  const prefersReduced = useReducedMotion()

  // Extract numeric part and optional suffix (e.g. "78%" -> 78, "%")
  const rawStr = String(value)
  const match = rawStr.match(/^(-?\d+(?:\.\d+)?)(.*)$/)
  const targetNum = match ? parseFloat(match[1]) : null
  const suffix = match ? match[2] : ''

  const [display, setDisplay] = useState<number>(targetNum ?? 0)

  useEffect(() => {
    if (targetNum === null || prefersReduced) {
      if (targetNum !== null) setDisplay(targetNum)
      return
    }

    let rafId = 0
    const startTime = performance.now()
    const startVal = 0

    const step = (now: number) => {
      const elapsed = Math.max(0, now - startTime)
      const progress = Math.min(elapsed / duration, 1)
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3)
      const next = startVal + (targetNum - startVal) * eased
      setDisplay(Number.isInteger(targetNum) ? Math.round(next) : Number(next.toFixed(1)))
      if (progress < 1) {
        rafId = requestAnimationFrame(step)
      }
    }

    rafId = requestAnimationFrame(step)
    return () => cancelAnimationFrame(rafId)
  }, [targetNum, duration, prefersReduced])

  if (targetNum === null) {
    return <>{value}</>
  }

  return (
    <span className="tabular-nums">
      {display}
      {suffix}
    </span>
  )
}

/* ── Stagger Reveal Container & Item ── */
export const StaggerGrid: React.FC<{
  children: React.ReactNode
  className?: string
}> = ({ children, className }) => {
  const prefersReduced = useReducedMotion()
  if (prefersReduced) {
    return <div className={className}>{children}</div>
  }
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: { staggerChildren: 0.035 },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export const StaggerItem: React.FC<{
  children: React.ReactNode
  className?: string
}> = ({ children, className }) => {
  const prefersReduced = useReducedMotion()
  if (prefersReduced) {
    return <div className={className}>{children}</div>
  }
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 8 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.24, ease: RIPPLE_EASE },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

/* ── Brief, Unobtrusive RIPPLE Brand Introduction (Once per session) ── */
const INTRO_SESSION_KEY = 'ripple_intro_seen_v1'

export const BrandIntro: React.FC = () => {
  const prefersReduced = useReducedMotion()
  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    try {
      return !sessionStorage.getItem(INTRO_SESSION_KEY)
    } catch {
      return false
    }
  })

  useEffect(() => {
    if (!visible) return
    try {
      sessionStorage.setItem(INTRO_SESSION_KEY, '1')
    } catch {
      // ignore storage errors
    }
    const timer = setTimeout(() => setVisible(false), prefersReduced ? 150 : 850)
    return () => clearTimeout(timer)
  }, [visible, prefersReduced])

  if (prefersReduced) return null

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3, ease: RIPPLE_EASE }}
          onClick={() => setVisible(false)}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#142C3A] cursor-pointer select-none"
          aria-hidden="true"
        >
          <div className="relative flex flex-col items-center gap-4">
            {/* Concentric Ripple Rings */}
            <div className="relative flex items-center justify-center w-16 h-16">
              <motion.span
                initial={{ scale: 0.6, opacity: 0.6 }}
                animate={{ scale: 2.1, opacity: 0 }}
                transition={{ duration: 0.85, ease: 'easeOut' }}
                className="absolute inset-0 rounded-full border border-[#3E887C]"
              />
              <motion.span
                initial={{ scale: 0.6, opacity: 0.5 }}
                animate={{ scale: 1.65, opacity: 0 }}
                transition={{ duration: 0.75, delay: 0.1, ease: 'easeOut' }}
                className="absolute inset-0 rounded-full border border-[#0D5B52]"
              />
              <motion.div
                initial={{ scale: 0.82, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.35, ease: RIPPLE_EASE }}
                className="w-12 h-12 rounded-xl bg-[#0D5B52] flex items-center justify-center shadow-lg border border-white/10"
              >
                <svg width="24" height="24" viewBox="0 0 18 18" fill="none">
                  <circle cx="9" cy="9" r="2.5" fill="white" />
                  <path d="M5 9a4 4 0 0 1 4-4" stroke="white" strokeWidth="1.5" strokeLinecap="round" opacity="0.8" />
                  <path d="M9 5a4 4 0 0 1 4 4" stroke="white" strokeWidth="1.5" strokeLinecap="round" opacity="0.8" />
                  <path d="M13 9a4 4 0 0 1-4 4" stroke="white" strokeWidth="1.5" strokeLinecap="round" opacity="0.8" />
                  <path d="M9 13a4 4 0 0 1-4-4" stroke="white" strokeWidth="1.5" strokeLinecap="round" opacity="0.8" />
                </svg>
              </motion.div>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.1, ease: RIPPLE_EASE }}
              className="text-center"
            >
              <div className="text-white text-lg font-bold tracking-[0.18em]">RIPPLE</div>
              <div className="text-[#A8B6BC] text-[11px] font-medium tracking-[0.22em] uppercase mt-0.5">
                Decision Intelligence
              </div>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
