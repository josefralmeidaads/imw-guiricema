import type { HTMLAttributes } from 'react'
import { cn } from '../lib/cn'

/**
 * Retângulo com shimmer — formato do conteúdo final (largura/altura vêm de
 * `className`), nunca um spinner genérico (ver CLAUDE.md raiz, "Estados de
 * UI obrigatórios"). `motion-reduce` cai para um pulso mais discreto.
 */
export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'animate-pulse rounded-sm bg-ink/10 motion-reduce:animate-none motion-reduce:opacity-60',
        className,
      )}
      {...props}
    />
  )
}
