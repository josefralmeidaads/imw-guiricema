import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Inbox } from 'lucide-react'
import { cn } from '../lib/cn'

export interface EmptyStateProps {
  icon?: LucideIcon
  title: string
  description?: string
  action?: ReactNode
  className?: string
}

/** Mensagem específica ao contexto (título/descrição vêm de quem consome) + CTA opcional. */
export function EmptyState({ icon: Icon = Inbox, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center gap-3 py-14 px-6 text-center', className)}>
      <Icon className="h-9 w-9 text-ink/30" strokeWidth={1.5} aria-hidden="true" />
      <p className="font-display text-lg text-ink">{title}</p>
      {description ? <p className="max-w-md text-sm text-ink/60">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  )
}
