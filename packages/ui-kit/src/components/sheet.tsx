import * as SheetPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import {
  type ComponentPropsWithoutRef,
  type ElementRef,
  forwardRef,
  type HTMLAttributes,
} from 'react'

import { cn } from '../lib/cn'

/**
 * Painel lateral — construído sobre `@radix-ui/react-dialog` (mesmo primitivo
 * de acessibilidade de um `Dialog` central, só que posicionado e animado como
 * uma gaveta). Usado para TODO formulário de criação/edição no admin (ver
 * CLAUDE.md raiz: "nunca um modal central" para formulários longos).
 *
 * Animação: as keyframes `sheet-slide-in`/`sheet-slide-out`/`overlay-show`/
 * `overlay-hide` são definidas em `apps/admin/tailwind.config.js` (não aqui —
 * este pacote não tem build/config Tailwind próprio, cada app consumidor
 * declara as keyframes que precisa, do mesmo jeito que já faz com as cores
 * ink/gold/terracotta). Sem essas keyframes registradas, o Sheet ainda
 * funciona (abre/fecha), só sem a transição de entrada/saída.
 */
export const Sheet = SheetPrimitive.Root
export const SheetTrigger = SheetPrimitive.Trigger
export const SheetClose = SheetPrimitive.Close
export const SheetPortal = SheetPrimitive.Portal

export const SheetOverlay = forwardRef<
  ElementRef<typeof SheetPrimitive.Overlay>,
  ComponentPropsWithoutRef<typeof SheetPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Overlay
    ref={ref}
    className={cn(
      'bg-ink/40 fixed inset-0 z-40',
      'data-[state=open]:animate-overlay-show data-[state=closed]:animate-overlay-hide',
      className,
    )}
    {...props}
  />
))
SheetOverlay.displayName = 'SheetOverlay'

export const SheetContent = forwardRef<
  ElementRef<typeof SheetPrimitive.Content>,
  ComponentPropsWithoutRef<typeof SheetPrimitive.Content>
>(({ className, children, ...props }, ref) => (
  <SheetPortal>
    <SheetOverlay />
    <SheetPrimitive.Content
      ref={ref}
      className={cn(
        'border-border bg-surface fixed inset-y-0 right-0 z-50 flex h-full w-full max-w-md flex-col gap-4 border-l p-6 shadow-lg focus:outline-none',
        'data-[state=open]:animate-sheet-slide-in data-[state=closed]:animate-sheet-slide-out',
        className,
      )}
      {...props}
    >
      {children}
      <SheetPrimitive.Close className="text-muted hover:bg-subtle hover:text-ink focus-visible:ring-ink/20 absolute top-4 right-4 rounded-sm p-1 transition-colors focus-visible:ring-2 focus-visible:outline-none">
        <X size={18} strokeWidth={1.75} aria-hidden="true" />
        <span className="sr-only">Fechar</span>
      </SheetPrimitive.Close>
    </SheetPrimitive.Content>
  </SheetPortal>
))
SheetContent.displayName = 'SheetContent'

export function SheetHeader({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('flex flex-col gap-1 pr-6', className)} {...props} />
  )
}

export function SheetFooter({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('mt-auto flex items-center gap-3 pt-4', className)}
      {...props}
    />
  )
}

export const SheetTitle = forwardRef<
  ElementRef<typeof SheetPrimitive.Title>,
  ComponentPropsWithoutRef<typeof SheetPrimitive.Title>
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Title
    ref={ref}
    className={cn('font-display text-ink text-lg font-semibold', className)}
    {...props}
  />
))
SheetTitle.displayName = 'SheetTitle'

export const SheetDescription = forwardRef<
  ElementRef<typeof SheetPrimitive.Description>,
  ComponentPropsWithoutRef<typeof SheetPrimitive.Description>
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Description
    ref={ref}
    className={cn('text-muted text-sm', className)}
    {...props}
  />
))
SheetDescription.displayName = 'SheetDescription'
