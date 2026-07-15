import { cva, type VariantProps } from 'class-variance-authority'
import { type ButtonHTMLAttributes, forwardRef } from 'react'

import { cn } from '../lib/cn'

/**
 * `primary`/`ghost`/`secondary` espelham `.btn-primary`/`.btn-ghost` do
 * mockup de referência (docs/preview-site-imw.html) — CTAs de marca (dourado/
 * parchment-translúcido/terracota), usados no hero do site e em ações
 * primárias de Sheet no admin. `outline`/`subtle`/`destructive` são as
 * variantes NEUTRAS (só tokens semânticos, nunca cor de marca) para chrome de
 * dashboard — Cancelar, ações de linha, sidebar, logout — que não fazem
 * sentido dourado/terracota (ver specs/admin-native-controls-to-shadcn.md,
 * Fase 2). `size` segue o padrão canônico do shadcn/ui Button (`default`/
 * `sm`/`icon`) para os muitos botões só-ícone que hoje têm padding ad hoc.
 */
export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-sm font-semibold transition-transform duration-200 ease-out border border-transparent disabled:opacity-50 disabled:pointer-events-none motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:hover:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
  {
    variants: {
      variant: {
        primary:
          'bg-gold text-ink hover:-translate-y-0.5 hover:scale-[1.03] hover:shadow-[0_14px_28px_-10px_rgba(217,164,65,0.6)]',
        ghost:
          'bg-transparent text-parchment border-parchment/40 hover:-translate-y-0.5 hover:bg-parchment/10',
        secondary:
          'bg-terracotta text-parchment hover:-translate-y-0.5 hover:brightness-110',
        outline:
          'rounded-lg border-border bg-surface text-ink hover:bg-subtle disabled:hover:bg-surface',
        subtle:
          'rounded-lg border-transparent bg-transparent text-muted hover:bg-subtle hover:text-ink disabled:hover:bg-transparent',
        destructive:
          'rounded-lg border-border bg-surface text-ink hover:border-danger/40 hover:bg-danger/10 hover:text-danger disabled:hover:border-border disabled:hover:bg-surface disabled:hover:text-ink',
        // `dark`: par de alto-contraste bg-ink/text-bg (mesmo par que
        // TooltipContent já usa). A sombra do hover reusa a MESMA variável
        // --ink do preenchimento (em vez de uma cor de sombra fixa) para que
        // ela sempre acompanhe a cor real do fundo do botão, em qualquer
        // tema — no dark, --ink resolve para um tom claro, e a sombra
        // acompanha automaticamente sem precisar de override dark: separado.
        dark: 'rounded-lg bg-ink text-bg hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-10px_rgb(var(--ink)/0.45)] disabled:hover:shadow-none',
      },
      size: {
        default: 'text-sm px-6 py-3',
        sm: 'text-sm px-3 py-1.5',
        icon: 'h-9 w-9 shrink-0 p-0',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'default',
    },
  },
)

export interface ButtonProps
  extends
    ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      />
    )
  },
)
Button.displayName = 'Button'
