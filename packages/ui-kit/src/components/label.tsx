import { forwardRef, type LabelHTMLAttributes } from 'react'

import { cn } from '../lib/cn'

export interface LabelProps extends LabelHTMLAttributes<HTMLLabelElement> {}

/** Rótulo padrão de campo de formulário — sempre pareado com `Input` via `htmlFor`/`id`. */
export const Label = forwardRef<HTMLLabelElement, LabelProps>(
  ({ className, ...props }, ref) => {
    return (
      <label
        ref={ref}
        className={cn(
          'text-ink text-sm leading-none font-medium peer-disabled:cursor-not-allowed peer-disabled:opacity-70',
          className,
        )}
        {...props}
      />
    )
  },
)
Label.displayName = 'Label'
