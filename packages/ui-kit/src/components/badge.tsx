import { cva, type VariantProps } from 'class-variance-authority'
import { forwardRef, type HTMLAttributes } from 'react'

import { cn } from '../lib/cn'

export const badgeVariants = cva(
  'inline-flex items-center rounded-sm px-2.5 py-1 font-mono text-xs font-bold tracking-wide',
  {
    variants: {
      variant: {
        gold: 'bg-gold text-ink',
        terracotta: 'bg-terracotta text-parchment',
        sage: 'bg-sage text-parchment',
        outline: 'border border-border text-ink',
        // Variantes "soft" (fundo pastel + texto colorido) — genéricas, para
        // badges de status/categoria (ex. publicado/rascunho, tipo de post)
        // em vez das cores sólidas de marca acima. Dependem dos tokens
        // success/warning/info/danger definidos no tailwind.config de cada
        // app (ver apps/admin/tailwind.config.js); apps que não os definem
        // simplesmente não geram a classe (no-op), sem quebrar nada.
        success: 'bg-success/15 text-success',
        neutral: 'bg-subtle text-muted',
        info: 'bg-info/15 text-info',
        warning: 'bg-warning/15 text-warning',
      },
    },
    defaultVariants: {
      variant: 'gold',
    },
  },
)

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant, ...props }, ref) => {
    return (
      <span
        ref={ref}
        className={cn(badgeVariants({ variant }), className)}
        {...props}
      />
    )
  },
)
Badge.displayName = 'Badge'
