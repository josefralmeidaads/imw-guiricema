import * as SeparatorPrimitive from '@radix-ui/react-separator'
import {
  type ComponentPropsWithoutRef,
  type ElementRef,
  forwardRef,
} from 'react'

import { cn } from '../lib/cn'

/**
 * Divisor (`@radix-ui/react-separator`) — substitui os `border-b`/`border-t`
 * avulsos que vários headers de card do admin reproduziam à mão (Fase 4, ver
 * specs/admin-native-controls-to-shadcn.md). `border-border` já é o par de
 * tokens neutros usado em toda borda estrutural do projeto.
 */
export const Separator = forwardRef<
  ElementRef<typeof SeparatorPrimitive.Root>,
  ComponentPropsWithoutRef<typeof SeparatorPrimitive.Root>
>(
  (
    { className, orientation = 'horizontal', decorative = true, ...props },
    ref,
  ) => (
    <SeparatorPrimitive.Root
      ref={ref}
      orientation={orientation}
      decorative={decorative}
      className={cn(
        'bg-border shrink-0',
        orientation === 'horizontal' ? 'h-px w-full' : 'h-full w-px',
        className,
      )}
      {...props}
    />
  ),
)
Separator.displayName = SeparatorPrimitive.Root.displayName
