import React from 'react'
import { Search } from 'lucide-react'
import { cn } from '@/lib/cn'

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string
  hint?: string
  error?: string
  leadingIcon?: React.ReactNode
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, hint, error, leadingIcon, className, id, ...props }, ref) => {
    const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-')
    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label htmlFor={inputId} className="text-sm font-medium text-ws-700">
            {label}
          </label>
        )}
        <div className="relative">
          {leadingIcon && (
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ws-400 pointer-events-none">
              {leadingIcon}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            className={cn(
              'w-full h-9 rounded-lg border bg-white text-sm text-ws-900 placeholder:text-ws-400',
              'focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500',
              'transition-colors duration-150',
              error
                ? 'border-danger-500 focus:ring-danger-500/30 focus:border-danger-500'
                : 'border-ws-200 hover:border-ws-300',
              leadingIcon ? 'pl-9 pr-3' : 'px-3',
              className
            )}
            {...props}
          />
        </div>
        {error ? (
          <p className="text-xs text-danger-600">{error}</p>
        ) : hint ? (
          <p className="text-xs text-ws-500">{hint}</p>
        ) : null}
      </div>
    )
  }
)
Input.displayName = 'Input'

export interface SearchInputProps extends Omit<InputProps, 'leadingIcon'> {}

export const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>((props, ref) => (
  <Input ref={ref} leadingIcon={<Search size={15} />} {...props} />
))
SearchInput.displayName = 'SearchInput'
