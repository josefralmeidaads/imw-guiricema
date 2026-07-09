import { forwardRef, type TextareaHTMLAttributes } from 'react'

import { cn } from '../lib/cn'

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {}

/** Campo multi-linha padrão (Descrição de post/evento etc.) — mesmo estilo visual do `Input`. */
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        className={cn(
          'border-border text-ink placeholder:text-muted flex min-h-[5.5rem] w-full resize-y rounded-sm border bg-surface px-3 py-2 text-sm transition-colors',
          'focus-visible:border-ink/30 focus-visible:ring-ink/20 focus-visible:ring-2 focus-visible:outline-none',
          'disabled:cursor-not-allowed disabled:opacity-50',
          className,
        )}
        {...props}
      />
    )
  },
)
Textarea.displayName = 'Textarea'
