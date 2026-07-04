import { cn } from '@imw/ui-kit'
import type { CSSProperties, ReactNode } from 'react'

import { useReveal } from '../hooks/use-reveal'

export interface RevealProps {
  children: ReactNode
  className?: string
  delayMs?: number
}

/** Wrapper de reveal-on-scroll (classe `.reveal`/`.in`, ver src/index.css e src/hooks/use-reveal.ts). */
export function Reveal({ children, className, delayMs }: RevealProps) {
  const { ref, isVisible } = useReveal<HTMLDivElement>()
  const style: CSSProperties | undefined = delayMs
    ? { transitionDelay: `${delayMs}ms` }
    : undefined

  return (
    <div
      ref={ref}
      className={cn('reveal', isVisible && 'in', className)}
      style={style}
    >
      {children}
    </div>
  )
}
