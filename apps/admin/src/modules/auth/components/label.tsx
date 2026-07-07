import { cn } from '@imw/ui-kit'
import { forwardRef, type LabelHTMLAttributes } from 'react'

/** Rótulo no visual dark/glass do módulo de auth — ver button.tsx sobre o motivo de não reaproveitar `Label` de `@imw/ui-kit`. */
export const AuthLabel = forwardRef<
  HTMLLabelElement,
  LabelHTMLAttributes<HTMLLabelElement>
>(({ className, ...props }, ref) => {
  return (
    <label
      ref={ref}
      className={cn(
        'text-xs font-medium leading-none text-white/70 peer-disabled:cursor-not-allowed peer-disabled:opacity-70',
        className,
      )}
      {...props}
    />
  )
})
AuthLabel.displayName = 'AuthLabel'
