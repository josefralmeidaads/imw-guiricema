import * as PopoverPrimitive from '@radix-ui/react-popover'
import {
  type ComponentPropsWithoutRef,
  type ElementRef,
  forwardRef,
} from 'react'

import { cn } from '../lib/cn'

/**
 * Painel flutuante ancorado a um trigger (`@radix-ui/react-popover`) — base
 * do futuro `DatePicker` (Fase 1, ver
 * specs/admin-native-controls-to-shadcn.md), reutilizável em qualquer outro
 * caso de conteúdo sob demanda fora de um formulário completo (Sheet/Dialog
 * seguem sendo os "modais" do admin). Sem animação de entrada/saída própria
 * — mesmo padrão de `Select` neste pacote, que também não anima.
 */
export const Popover = PopoverPrimitive.Root
export const PopoverTrigger = PopoverPrimitive.Trigger
export const PopoverAnchor = PopoverPrimitive.Anchor

export const PopoverContent = forwardRef<
  ElementRef<typeof PopoverPrimitive.Content>,
  ComponentPropsWithoutRef<typeof PopoverPrimitive.Content>
>(({ className, align = 'center', sideOffset = 4, ...props }, ref) => (
  <PopoverPrimitive.Portal>
    <PopoverPrimitive.Content
      ref={ref}
      align={align}
      sideOffset={sideOffset}
      className={cn(
        'border-border bg-surface text-ink z-50 w-72 rounded-md border p-4 shadow-md outline-none',
        className,
      )}
      {...props}
    />
  </PopoverPrimitive.Portal>
))
PopoverContent.displayName = PopoverPrimitive.Content.displayName
