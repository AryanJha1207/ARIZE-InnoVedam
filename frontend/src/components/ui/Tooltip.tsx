import React, { useState } from 'react'
import { cn } from '@/lib/cn'

type TooltipPosition = 'top' | 'bottom' | 'left' | 'right'

interface TooltipProps {
  content: React.ReactNode
  position?: TooltipPosition
  className?: string
  children: React.ReactNode
}

const positionStyles: Record<TooltipPosition, { container: string; arrow: string }> = {
  top:    { container: 'bottom-full left-1/2 -translate-x-1/2 mb-2', arrow: 'top-full left-1/2 -translate-x-1/2 border-t-ws-800' },
  bottom: { container: 'top-full left-1/2 -translate-x-1/2 mt-2',   arrow: 'bottom-full left-1/2 -translate-x-1/2 border-b-ws-800' },
  left:   { container: 'right-full top-1/2 -translate-y-1/2 mr-2',   arrow: 'left-full top-1/2 -translate-y-1/2 border-l-ws-800' },
  right:  { container: 'left-full top-1/2 -translate-y-1/2 ml-2',    arrow: 'right-full top-1/2 -translate-y-1/2 border-r-ws-800' },
}

export const Tooltip: React.FC<TooltipProps> = ({
  content,
  position = 'top',
  className,
  children,
}) => {
  const [visible, setVisible] = useState(false)
  const { container } = positionStyles[position]

  return (
    <div
      className="relative inline-flex"
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
    >
      {children}
      {visible && (
        <div
          className={cn(
            'absolute z-50 px-2.5 py-1.5 text-xs font-medium text-white bg-ws-900 rounded-lg',
            'whitespace-nowrap pointer-events-none shadow-md rp-fade-in',
            container,
            className
          )}
          role="tooltip"
        >
          {content}
        </div>
      )}
    </div>
  )
}
