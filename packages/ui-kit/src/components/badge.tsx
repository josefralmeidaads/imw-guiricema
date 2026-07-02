import { forwardRef, type HTMLAttributes } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '../lib/cn'

export const badgeVariants = cva(
  'inline-flex items-center rounded-sm px-2.5 py-1 font-mono text-xs font-bold tracking-wide',
  {
    variants: {
      variant: {
        gold: 'bg-gold text-ink',
        terracotta: 'bg-terracotta text-parchment',
        sage: 'bg-sage text-parchment',
        outline: 'border border-ink/20 text-ink',
      },
    },
    defaultVariants: {
      variant: 'gold',
    },
  },
)

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(({ className, variant, ...props }, ref) => {
  return <span ref={ref} className={cn(badgeVariants({ variant }), className)} {...props} />
})
Badge.displayName = 'Badge'
