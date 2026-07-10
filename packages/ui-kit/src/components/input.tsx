import { forwardRef, type InputHTMLAttributes } from 'react'

import { cn } from '../lib/cn'

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {}

/** Campo de texto padrão — usado por todo formulário do admin (React Hook Form + zodResolver). */
export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, ...props }, ref) => {
    return (
      <input
        ref={ref}
        className={cn(
          'border-border text-ink placeholder:text-muted bg-surface flex h-10 w-full rounded-sm border px-3 py-2 text-sm transition-colors',
          'focus-visible:border-ink/30 focus-visible:ring-ink/20 focus-visible:ring-2 focus-visible:outline-none',
          'disabled:cursor-not-allowed disabled:opacity-50',
          className,
        )}
        {...props}
      />
    )
  },
)
Input.displayName = 'Input'
