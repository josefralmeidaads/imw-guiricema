import * as PopoverPrimitive from '@radix-ui/react-popover'
import {
  type ComponentPropsWithoutRef,
  type ElementRef,
  forwardRef,
} from 'react'

import { cn } from '../lib/cn'

/**
 * Painel flutuante ancorado a um trigger (`@radix-ui/react-popover`) — base
 * do `DatePicker` (Fase 1) e do `Combobox` (Fase 4, ver
 * specs/admin-native-controls-to-shadcn.md), reutilizável em qualquer outro
 * caso de conteúdo sob demanda fora de um formulário completo (Sheet/Dialog
 * seguem sendo os "modais" do admin). Sem animação de entrada/saída própria
 * — mesmo padrão de `Select` neste pacote, que também não anima.
 *
 * `pointer-events-auto` é obrigatório aqui: quando um `Sheet`/`Dialog` (modal
 * do Radix) está aberto, ele trava `pointer-events: none` no `<body>` inteiro
 * e só reabilita pointer-events pro próprio conteúdo do Dialog. Como o
 * `PopoverContent` é um portal SEPARADO (não é filho do conteúdo do Sheet),
 * ele herda esse `none` do body e fica visualmente por cima mas inclicável —
 * bug real encontrado em produção: abrir o `DatePicker` (que usa este
 * `Popover`) dentro de um `Sheet` deixava o calendário visível mas nenhum dia
 * respondia a clique. Sem esse override, todo consumidor de `Popover` aberto
 * de dentro de um `Sheet`/`Dialog` (inclusive `Combobox`) teria o mesmo bug.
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
        'border-border bg-surface text-ink pointer-events-auto z-50 w-72 rounded-md border p-4 shadow-md outline-none',
        className,
      )}
      {...props}
    />
  </PopoverPrimitive.Portal>
))
PopoverContent.displayName = PopoverPrimitive.Content.displayName
