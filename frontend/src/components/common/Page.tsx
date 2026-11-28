import React from 'react'
import { motion } from 'motion/react'
import { cn } from '@/lib/cn'

interface PageProps {
  title: string
  subtitle?: string
  actions?: React.ReactNode
  children: React.ReactNode
  className?: string
}

export const Page: React.FC<PageProps> = ({ title, subtitle, actions, children, className }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
      className={cn('w-full max-w-[1280px] mx-auto px-6 py-8', className)}
    >
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-border mb-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink">{title}</h1>
          {subtitle && <p className="text-xs text-ink-muted mt-1">{subtitle}</p>}
        </div>
        {actions && <div className="flex items-center gap-2.5 shrink-0">{actions}</div>}
      </header>

      {/* Main Content */}
      <main>{children}</main>
    </motion.div>
  )
}
