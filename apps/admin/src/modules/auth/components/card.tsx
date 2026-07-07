import { cn } from '@imw/ui-kit'
import { forwardRef, type HTMLAttributes } from 'react'

/**
 * Card no visual dark/glass do módulo de auth (fundo translúcido + blur +
 * borda sutil) — ver button.tsx sobre o motivo de não reaproveitar `Card` de
 * `@imw/ui-kit`.
 */
export const AuthCard = forwardRef<
  HTMLDivElement,
  HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      'overflow-hidden rounded-3xl border border-white/10 bg-neutral-900/60 shadow-2xl shadow-black/40 backdrop-blur-xl',
      className,
    )}
    {...props}
  />
))
AuthCard.displayName = 'AuthCard'

export const AuthCardHeader = forwardRef<
  HTMLDivElement,
  HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn('flex flex-col gap-1.5 p-8 pb-4', className)}
    {...props}
  />
))
AuthCardHeader.displayName = 'AuthCardHeader'

export const AuthCardTitle = forwardRef<
  HTMLHeadingElement,
  HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
  <h1
    ref={ref}
    className={cn('text-xl font-bold text-white', className)}
    {...props}
  />
))
AuthCardTitle.displayName = 'AuthCardTitle'

export const AuthCardDescription = forwardRef<
  HTMLParagraphElement,
  HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p
    ref={ref}
    className={cn('text-sm leading-relaxed text-white/50', className)}
    {...props}
  />
))
AuthCardDescription.displayName = 'AuthCardDescription'

export const AuthCardContent = forwardRef<
  HTMLDivElement,
  HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn('p-8 pt-4', className)} {...props} />
))
AuthCardContent.displayName = 'AuthCardContent'
