import { cn } from '@imw/ui-kit'
import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react'

export interface AuthInputProps extends InputHTMLAttributes<HTMLInputElement> {
  /** Ícone (lucide-react) exibido dentro do input, à esquerda — ver referência visual da spec. */
  icon?: ReactNode
  /** Elemento interativo à direita (ex.: botão de mostrar/ocultar senha). */
  rightSlot?: ReactNode
}

/** Campo de texto no visual dark/glass do módulo de auth — ver button.tsx sobre o motivo de não reaproveitar `Input` de `@imw/ui-kit`. */
export const AuthInput = forwardRef<HTMLInputElement, AuthInputProps>(
  ({ className, icon, rightSlot, ...props }, ref) => {
    return (
      <div className="relative">
        {icon ? (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/40">
            {icon}
          </span>
        ) : null}
        <input
          ref={ref}
          className={cn(
            'h-11 w-full rounded-xl border border-white/10 bg-white/5 text-sm text-white backdrop-blur-sm transition-colors placeholder:text-white/40',
            icon ? 'pl-10' : 'pl-4',
            rightSlot ? 'pr-10' : 'pr-4',
            'focus-visible:border-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20',
            'disabled:cursor-not-allowed disabled:opacity-50',
            className,
          )}
          {...props}
        />
        {rightSlot ? (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40">
            {rightSlot}
          </span>
        ) : null}
      </div>
    )
  },
)
AuthInput.displayName = 'AuthInput'
