import { Card, CardContent } from '@imw/ui-kit'
import type { LucideIcon } from 'lucide-react'
import { CalendarDays, ClipboardList, Users } from 'lucide-react'

import { groupByServiceDate } from '../lib/louvor-schedule-format'
import type { LouvorScheduleAssignmentDto } from '../louvor-types'

/** Classes literais (não interpoladas) -- ver schedule-summary-cards.tsx
 *  (Mídia) para o racional do scanner de conteúdo do Tailwind. Usa
 *  chart-4/1/2 (em vez de 1/2/3 de Mídia) só pra variar levemente a
 *  paleta entre os dois submenus -- não é regra de negócio. */
const ACCENTS = {
  total: {
    border: 'border-t-chart-4',
    iconBg: 'bg-chart-4/15',
    iconText: 'text-chart-4',
  },
  people: {
    border: 'border-t-chart-2',
    iconBg: 'bg-chart-2/15',
    iconText: 'text-chart-2',
  },
  dates: {
    border: 'border-t-chart-3',
    iconBg: 'bg-chart-3/15',
    iconText: 'text-chart-3',
  },
} as const

interface SummaryTile {
  key: keyof typeof ACCENTS
  icon: LucideIcon
  label: string
  value: number
}

export interface LouvorScheduleSummaryCardsProps {
  assignments: LouvorScheduleAssignmentDto[]
  periodLabel: string
}

/**
 * Sibling de schedule-summary-cards.tsx (Mídia) -- resumo mensal (3
 * estatísticas), 100% derivado de `assignments` já buscado pela tela (zero
 * chamada de API extra, zero dado mockado). Sem delta/sparkline (mesmo
 * racional do sibling).
 */
export function LouvorScheduleSummaryCards({
  assignments,
  periodLabel,
}: LouvorScheduleSummaryCardsProps) {
  const distinctPeople = new Set(assignments.map((a) => a.userId)).size
  const distinctDates = groupByServiceDate(assignments).length

  const tiles: SummaryTile[] = [
    {
      key: 'total',
      icon: ClipboardList,
      label: `Escalações em ${periodLabel}`,
      value: assignments.length,
    },
    {
      key: 'people',
      icon: Users,
      label: 'Pessoas distintas escaladas',
      value: distinctPeople,
    },
    {
      key: 'dates',
      icon: CalendarDays,
      label: 'Cultos com escala lançada',
      value: distinctDates,
    },
  ]

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {tiles.map((tile) => {
        const accent = ACCENTS[tile.key]
        const Icon = tile.icon
        return (
          <Card
            key={tile.key}
            className={`rounded-xl border-border shadow-sm transition-shadow hover:shadow-md ${accent.border} border-t-[3px]`}
          >
            <CardContent className="flex items-center gap-3 p-4">
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${accent.iconBg} ${accent.iconText}`}
                aria-hidden="true"
              >
                <Icon size={18} strokeWidth={1.75} />
              </span>
              <div>
                <p className="text-xl font-bold tabular-nums text-ink">
                  {tile.value}
                </p>
                <p className="text-xs text-muted">{tile.label}</p>
              </div>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
