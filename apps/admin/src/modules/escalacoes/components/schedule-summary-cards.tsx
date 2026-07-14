import { Card, CardContent } from '@imw/ui-kit'
import type { LucideIcon } from 'lucide-react'
import { CalendarDays, ClipboardList, Users } from 'lucide-react'

import { groupByServiceDate } from '../lib/schedule-format'
import type { ScheduleAssignmentDto } from '../types'

/** Classes literais (não interpoladas) — o scanner de conteúdo do Tailwind
 *  precisa ver a string inteira no código-fonte para gerar a classe; um
 *  template `border-t-${accent}` não seria detectado (ver
 *  `specs/charts-and-metrics.md`). `chart-1..5` reagem ao tema sozinhos
 *  (CSS variables), diferente das cores fixas que o Recharts exige. */
const ACCENTS = {
  total: {
    border: 'border-t-chart-1',
    iconBg: 'bg-chart-1/15',
    iconText: 'text-chart-1',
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

export interface ScheduleSummaryCardsProps {
  assignments: ScheduleAssignmentDto[]
  periodLabel: string
}

/**
 * Resumo mensal compacto (3 estatísticas) da escala de Mídia — sempre
 * derivado de `assignments` já buscado pela tela (nenhuma chamada de API
 * extra, nenhum dado mockado, ver `specs/charts-and-metrics.md` e
 * `specs/dashboard-components.md`). Sem delta/sparkline: não há série
 * histórica equivalente à de Financeiro para este módulo — inventar uma
 * tendência sem dado real violaria a regra "nunca dado mockado" do brief.
 * Só renderiza com dado (mesmo critério de `ScheduleDistributionChart`) —
 * quando vazio, o `EmptyState` da tabela já comunica isso.
 */
export function ScheduleSummaryCards({
  assignments,
  periodLabel,
}: ScheduleSummaryCardsProps) {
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
