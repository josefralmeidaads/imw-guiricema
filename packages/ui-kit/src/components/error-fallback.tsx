import { AlertTriangle, RotateCw } from 'lucide-react'

import { cn } from '../lib/cn'
import { Button } from './button'

export interface ErrorFallbackProps {
  title?: string
  description?: string
  onRetry: () => void
  className?: string
}

/** Fallback de erro com ação de retry — obrigatório em toda tela com dado assíncrono. */
export function ErrorFallback({
  title = 'Não foi possível carregar',
  description = 'Ocorreu um erro ao buscar essas informações. Tente novamente.',
  onRetry,
  className,
}: ErrorFallbackProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center gap-3 px-6 py-14 text-center',
        className,
      )}
    >
      <AlertTriangle
        className="text-terracotta h-9 w-9 dark:text-red-400"
        strokeWidth={1.5}
        aria-hidden="true"
      />
      <p className="font-display text-ink text-lg dark:text-zinc-50">
        {title}
      </p>
      <p className="text-ink/60 max-w-md text-sm dark:text-zinc-400">
        {description}
      </p>
      <Button
        type="button"
        variant="secondary"
        onClick={onRetry}
        className="mt-2"
      >
        <RotateCw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        Tentar novamente
      </Button>
    </div>
  )
}
