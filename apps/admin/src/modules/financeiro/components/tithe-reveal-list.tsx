import { Equal, Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'

import { formatBRL } from '../lib/money'
import type { TitheEntryDto } from '../types'

interface TitheRevealListProps {
  tithes: TitheEntryDto[]
}

/**
 * Lista de dízimos com revelação progressiva do nome do dizimista — nunca
 * revela todo mundo de uma vez (ver apps/admin/src/modules/financeiro/CLAUDE.md,
 * "Regras de exibição de dado sensível"). Cada linha tem seu próprio toggle.
 */
export function TitheRevealList({ tithes }: TitheRevealListProps) {
  const [revealedIds, setRevealedIds] = useState<Set<string>>(new Set())

  const toggleRevealed = (id: string): void => {
    setRevealedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  if (tithes.length === 0) {
    return (
      <p className="py-4 text-sm text-muted dark:text-zinc-500">
        Nenhum dízimo lançado neste culto.
      </p>
    )
  }

  return (
    <>
      <ul className="flex flex-col gap-2">
        {tithes.map((tithe) => {
          const isRevealed = revealedIds.has(tithe.id)
          return (
            <li
              key={tithe.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface px-3 py-2 shadow-sm transition hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="min-w-0 flex-1">
                <span
                  className={
                    'block truncate text-sm font-medium text-ink dark:text-zinc-100' +
                    (isRevealed ? '' : ' select-none blur-sm')
                  }
                >
                  {tithe.donorName}
                </span>
                {tithe.rol ? (
                  <span className="text-xs text-muted dark:text-zinc-500">
                    Rol {tithe.rol}
                  </span>
                ) : null}
              </div>
              <span className="text-sm font-medium tabular-nums text-ink dark:text-zinc-100">
                {formatBRL(tithe.amount)}
              </span>
              <button
                type="button"
                onClick={() => toggleRevealed(tithe.id)}
                aria-label={
                  isRevealed
                    ? `Ocultar nome de ${tithe.donorName}`
                    : 'Revelar nome do dizimista'
                }
                className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-sm border border-border text-muted transition-colors hover:bg-subtle hover:text-ink dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                {isRevealed ? (
                  <EyeOff size={18} strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Eye size={18} strokeWidth={1.75} aria-hidden="true" />
                )}
              </button>
            </li>
          )
        })}
      </ul>
      {tithes.length > 0 ? (
        <div className="mt-1 flex items-center justify-between gap-3 border-t border-border pt-2 text-sm font-semibold text-ink dark:border-zinc-800 dark:text-zinc-50">
          <span className="flex items-center gap-1.5">
            <Equal size={14} strokeWidth={1.75} aria-hidden="true" />
            Total
          </span>
          <span className="tabular-nums">
            {formatBRL(tithes.reduce((sum, tithe) => sum + tithe.amount, 0))}
          </span>
        </div>
      ) : null}
    </>
  )
}
