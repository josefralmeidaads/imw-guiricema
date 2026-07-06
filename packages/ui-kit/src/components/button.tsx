import { cva, type VariantProps } from 'class-variance-authority'
import { type ButtonHTMLAttributes, forwardRef } from 'react'

import { cn } from '../lib/cn'

/**
 * Variantes espelham `.btn-primary`/`.btn-ghost` do mockup de referência
 * (docs/preview-site-imw.html) — primary = dourado sólido, ghost = contorno
 * translúcido sobre fundo escuro. `secondary` cobre o CTA terracota citado
 * no CLAUDE.md do site (uso fora do hero, ex. sobre fundo claro).
 */
export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-sm font-semibold text-sm px-6 py-3 transition-transform duration-200 ease-out border border-transparent disabled:opacity-50 disabled:pointer-events-none motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:hover:scale-100',
  {
    variants: {
      variant: {
        primary:
          'bg-gold text-ink hover:-translate-y-0.5 hover:scale-[1.03] hover:shadow-[0_14px_28px_-10px_rgba(217,164,65,0.6)]',
        ghost:
          'bg-transparent text-parchment border-parchment/40 hover:-translate-y-0.5 hover:bg-parchment/10',
        secondary:
          'bg-terracotta text-parchment hover:-translate-y-0.5 hover:brightness-110',
      },
    },
    defaultVariants: {
      variant: 'primary',
    },
  },
)

export interface ButtonProps
  extends
    ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(buttonVariants({ variant }), className)}
        {...props}
      />
    )
  },
)
Button.displayName = 'Button'
