import React from 'react'
import { Loader2 } from 'lucide-react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/cn'

const buttonVariants = cva(
  'inline-flex items-center justify-center font-medium transition-colors duration-120 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 select-none cursor-pointer',
  {
    variants: {
      variant: {
        primary: 'bg-accent text-white hover:bg-accent-hover shadow-none border border-transparent',
        secondary: 'bg-surface text-ink border border-border hover:bg-canvas hover:border-[#D1D1CE]',
        ghost: 'bg-transparent text-ink hover:bg-canvas border border-transparent',
        danger: 'bg-[#DC2626] text-white hover:bg-[#B91C1C] border border-transparent',
      },
      size: {
        sm: 'h-7 px-2.5 text-xs rounded-[6px] gap-1.5',
        md: 'h-8 px-3.5 text-sm rounded-[6px] gap-2',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  loading?: boolean
  leadingIcon?: React.ReactNode
  trailingIcon?: React.ReactNode
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, loading, leadingIcon, trailingIcon, children, disabled, ...props }, ref) => {
    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      >
        {loading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
        ) : (
          leadingIcon && <span className="shrink-0 flex items-center">{leadingIcon}</span>
        )}
        <span>{children}</span>
        {!loading && trailingIcon && <span className="shrink-0 flex items-center">{trailingIcon}</span>}
      </button>
    )
  }
)

Button.displayName = 'Button'
