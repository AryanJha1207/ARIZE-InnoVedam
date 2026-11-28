import React, { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'

export interface TooltipProps {
  content: React.ReactNode
  delay?: number
  children: React.ReactElement<React.HTMLAttributes<HTMLElement>>
}

export const Tooltip: React.FC<TooltipProps> = ({ content, delay = 400, children }) => {
  const [isOpen, setIsOpen] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const targetRef = useRef<HTMLElement | null>(null)
  const [coords, setCoords] = useState<{ x: number; y: number } | null>(null)

  const handleMouseEnter = (e: React.MouseEvent<HTMLElement>) => {
    const el = e.currentTarget
    targetRef.current = el
    timerRef.current = setTimeout(() => {
      const rect = el.getBoundingClientRect()
      setCoords({
        x: rect.left + rect.width / 2,
        y: rect.top - 6,
      })
      setIsOpen(true)
    }, delay)
  }

  const handleMouseLeave = () => {
    if (timerRef.current) clearTimeout(timerRef.current)
    setIsOpen(false)
  }

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      if (timerRef.current) clearTimeout(timerRef.current)
      setIsOpen(false)
    }
  }

  useEffect(() => {
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown)
      return () => window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  return (
    <>
      {React.cloneElement(children, {
        onMouseEnter: (e: React.MouseEvent<HTMLElement>) => {
          handleMouseEnter(e)
          children.props.onMouseEnter?.(e)
        },
        onMouseLeave: (e: React.MouseEvent<HTMLElement>) => {
          handleMouseLeave()
          children.props.onMouseLeave?.(e)
        },
        onFocus: (e: React.FocusEvent<HTMLElement>) => {
          handleMouseEnter(e as unknown as React.MouseEvent<HTMLElement>)
          children.props.onFocus?.(e)
        },
        onBlur: (e: React.FocusEvent<HTMLElement>) => {
          handleMouseLeave()
          children.props.onBlur?.(e)
        },
      })}
      <AnimatePresence>
        {isOpen && coords && (
          <motion.div
            initial={{ opacity: 0, y: 2, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 1, scale: 0.98 }}
            transition={{ duration: 0.12 }}
            style={{
              position: 'fixed',
              left: coords.x,
              top: coords.y,
              transform: 'translate(-50%, -100%)',
              zIndex: 9999,
            }}
            className="pointer-events-none px-2 py-1 text-xs text-white bg-[#111113] rounded-[4px] shadow-sm whitespace-nowrap"
            role="tooltip"
          >
            {content}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
