import type { LucideIcon } from 'lucide-react'
import { Inbox } from 'lucide-react'
import type { ReactNode } from 'react'

import { cn } from '../lib/cn'

export interface EmptyStateProps {
  icon?: LucideIcon
  title: string
  description?: string
  action?: ReactNode
  className?: string
}

/** Mensagem específica ao contexto (título/descrição vêm de quem consome) + CTA opcional. */
export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center gap-3 px-6 py-14 text-center',
        className,
      )}
    >
      <Icon
        className="text-ink/30 h-9 w-9 dark:text-white/30"
        strokeWidth={1.5}
        aria-hidden="true"
      />
      <p className="font-display text-ink text-lg dark:text-zinc-50">
        {title}
      </p>
      {description ? (
        <p className="text-ink/60 max-w-md text-sm dark:text-zinc-400">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  )
}
