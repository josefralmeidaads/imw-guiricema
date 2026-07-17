import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import {
  type ComponentPropsWithoutRef,
  type ElementRef,
  forwardRef,
  type HTMLAttributes,
} from 'react'

import { cn } from '../lib/cn'

/**
 * Diálogo genérico — construído sobre `@radix-ui/react-dialog` (foco preso,
 * `Escape` fecha, clique fora fecha). Diferente de `AlertDialog` (reservado
 * a confirmação destrutiva, sem botão de fechar, `max-w-sm`), este é o
 * diálogo de propósito geral: tem botão de fechar (X) no canto superior
 * direito e é maior (`max-w-lg`) para caber conteúdo mais rico (imagem +
 * texto + lista + formulário).
 */
export const Dialog = DialogPrimitive.Root
export const DialogTrigger = DialogPrimitive.Trigger
export const DialogPortal = DialogPrimitive.Portal
export const DialogClose = DialogPrimitive.Close

export const DialogOverlay = forwardRef<
  ElementRef<typeof DialogPrimitive.Overlay>,
  ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      'bg-ink/40 fixed inset-0 z-40',
      'data-[state=open]:animate-overlay-show data-[state=closed]:animate-overlay-hide',
      className,
    )}
    {...props}
  />
))
DialogOverlay.displayName = 'DialogOverlay'

export interface DialogContentProps extends ComponentPropsWithoutRef<
  typeof DialogPrimitive.Content
> {
  /** Classe extra só pro overlay (ex.: `backdrop-blur-md`) — opcional, não
   *  muda o overlay padrão (`bg-ink/40`) de quem não passar nada. */
  overlayClassName?: string
}

export const DialogContent = forwardRef<
  ElementRef<typeof DialogPrimitive.Content>,
  DialogContentProps
>(({ className, overlayClassName, children, ...props }, ref) => (
  <DialogPortal>
    <DialogOverlay className={overlayClassName} />
    <DialogPrimitive.Content
      ref={ref}
      className={cn(
        'border-border bg-surface fixed top-1/2 left-1/2 z-50 max-h-[calc(100%-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-md border p-6 shadow-lg focus:outline-none',
        'data-[state=open]:animate-dialog-show data-[state=closed]:animate-dialog-hide',
        className,
      )}
      {...props}
    >
      {children}
      <DialogPrimitive.Close
        className="text-muted hover:bg-subtle hover:text-ink focus-visible:ring-ink/20 absolute top-4 right-4 rounded-sm p-1 transition-colors focus:outline-none focus-visible:ring-2"
        aria-label="Fechar"
      >
        <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
      </DialogPrimitive.Close>
    </DialogPrimitive.Content>
  </DialogPortal>
))
DialogContent.displayName = 'DialogContent'

export function DialogHeader({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('flex flex-col gap-1.5', className)} {...props} />
}

export function DialogFooter({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('mt-5 flex justify-end gap-3', className)} {...props} />
  )
}

export const DialogTitle = forwardRef<
  ElementRef<typeof DialogPrimitive.Title>,
  ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn(
      'font-display text-ink pr-6 text-base font-semibold',
      className,
    )}
    {...props}
  />
))
DialogTitle.displayName = 'DialogTitle'

export const DialogDescription = forwardRef<
  ElementRef<typeof DialogPrimitive.Description>,
  ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn('text-muted text-sm', className)}
    {...props}
  />
))
DialogDescription.displayName = 'DialogDescription'
