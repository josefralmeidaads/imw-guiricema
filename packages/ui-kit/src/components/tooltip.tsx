import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import {
  type ComponentPropsWithoutRef,
  type ElementRef,
  forwardRef,
} from 'react'

import { cn } from '../lib/cn'

/**
 * Tooltip acessível (`@radix-ui/react-tooltip`) — substitui o atributo
 * `title=` nativo do browser em botões só-ícone (Fase 3, ver
 * specs/admin-native-controls-to-shadcn.md). `TooltipProvider` deve envolver
 * a árvore uma única vez (ex.: perto da raiz do app), não por instância.
 * Cores propositalmente invertidas (`bg-ink`/`text-bg`, o par de tokens
 * neutros que já são opostos entre si nos dois temas, mesmo raciocínio do
 * estado marcado de `Checkbox`) — o tooltip precisa se destacar do conteúdo
 * abaixo dele independente do tema ativo.
 */
export const TooltipProvider = TooltipPrimitive.Provider
export const Tooltip = TooltipPrimitive.Root
export const TooltipTrigger = TooltipPrimitive.Trigger

export const TooltipContent = forwardRef<
  ElementRef<typeof TooltipPrimitive.Content>,
  ComponentPropsWithoutRef<typeof TooltipPrimitive.Content>
>(({ className, sideOffset = 4, ...props }, ref) => (
  <TooltipPrimitive.Portal>
    <TooltipPrimitive.Content
      ref={ref}
      sideOffset={sideOffset}
      className={cn(
        'bg-ink text-bg z-50 rounded-lg px-3 py-1.5 text-xs shadow-md',
        className,
      )}
      {...props}
    />
  </TooltipPrimitive.Portal>
))
TooltipContent.displayName = TooltipPrimitive.Content.displayName
