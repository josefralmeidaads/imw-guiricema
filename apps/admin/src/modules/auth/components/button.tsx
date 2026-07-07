import { cn } from '@imw/ui-kit'
import { cva, type VariantProps } from 'class-variance-authority'
import { type ButtonHTMLAttributes, forwardRef } from 'react'

/**
 * Botão no padrão oficial shadcn/ui (cva + Tailwind), escopado ao visual
 * dark/glass do módulo de auth (ver specs/admin-shadcn-redesign.md) — não
 * reaproveita o `Button` de `@imw/ui-kit` porque suas variantes (`primary`/
 * `secondary`) pertencem à identidade visual atual do resto do Admin.
 */
export const authButtonVariants = cva(
  'inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        solid: 'bg-white text-neutral-900 hover:bg-white/90',
        glass:
          'border border-white/10 bg-white/5 text-white backdrop-blur-sm hover:bg-white/10',
      },
    },
    defaultVariants: {
      variant: 'solid',
    },
  },
)

export interface AuthButtonProps
  extends
    ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof authButtonVariants> {}

export const AuthButton = forwardRef<HTMLButtonElement, AuthButtonProps>(
  ({ className, variant, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(authButtonVariants({ variant }), className)}
        {...props}
      />
    )
  },
)
AuthButton.displayName = 'AuthButton'
