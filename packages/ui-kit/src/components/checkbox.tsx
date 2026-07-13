import * as CheckboxPrimitive from '@radix-ui/react-checkbox'
import { Check, Minus } from 'lucide-react'
import {
  type ComponentPropsWithoutRef,
  type ElementRef,
  forwardRef,
} from 'react'

import { cn } from '../lib/cn'

export interface CheckboxProps extends ComponentPropsWithoutRef<
  typeof CheckboxPrimitive.Root
> {}

/**
 * Checkbox acessível (`@radix-ui/react-checkbox`) — estado marcado usa
 * `ink`/`bg` (os dois tokens neutros que já são opostos entre si em ambos os
 * temas, ver apps/admin/src/index.css), nunca cor literal fixa. Foco/hover
 * seguem o mesmo tratamento já usado por `Select` neste pacote
 * (`focus-visible:ring-ink/20`). Suporta `checked="indeterminate"` (seleção
 * parcial — ex.: "Selecionar tudo" de uma tabela quando só parte das linhas
 * está marcada).
 */
export const Checkbox = forwardRef<
  ElementRef<typeof CheckboxPrimitive.Root>,
  CheckboxProps
>(({ className, ...props }, ref) => (
  <CheckboxPrimitive.Root
    ref={ref}
    className={cn(
      'border-border bg-surface flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border shadow-sm transition-colors',
      'hover:border-ink/30',
      'focus-visible:border-ink/30 focus-visible:ring-ink/20 focus:outline-none focus-visible:ring-2',
      'disabled:cursor-not-allowed disabled:opacity-50',
      'data-[state=checked]:bg-ink data-[state=checked]:border-ink data-[state=checked]:text-bg',
      'data-[state=indeterminate]:bg-ink data-[state=indeterminate]:border-ink data-[state=indeterminate]:text-bg',
      className,
    )}
    {...props}
  >
    <CheckboxPrimitive.Indicator className="flex items-center justify-center">
      {props.checked === 'indeterminate' ? (
        <Minus size={11} strokeWidth={3} aria-hidden="true" />
      ) : (
        <Check size={11} strokeWidth={3} aria-hidden="true" />
      )}
    </CheckboxPrimitive.Indicator>
  </CheckboxPrimitive.Root>
))
Checkbox.displayName = 'Checkbox'
