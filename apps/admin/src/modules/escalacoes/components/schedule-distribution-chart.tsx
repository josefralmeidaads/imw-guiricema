import { Card, CardContent } from '@imw/ui-kit'
import { BarChart3 } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { useThemeStore } from '../../../store/theme.store'
import { MODULE_ACCENT_COLOR } from '../lib/colors'
import type { ScheduleAssignmentDto } from '../types'
import { SectionCardHeader } from './section-card-header'

/** Cor das barras derivada do token `chart-1` (ver `src/index.css`,
 * "Fase 2 do redesign shadcn.io") em vez do `MODULE_ACCENT_COLOR` fixo — o
 * Recharts não herda `.dark` (SVG/inline style), então o valor por tema
 * precisa ser explícito (ver `specs/charts-and-metrics.md`). Uma única cor
 * pra todas as barras — o eixo Y já identifica cada pessoa, então
 * cor-por-pessoa só adicionaria ruído (ver skill dataviz, "color follows the
 * entity" — aqui a entidade é o rótulo, não a barra). */
const CHART_1_LIGHT = '#2563EB' // rgb(37 99 235) — blue-600, --chart-1 no :root
const CHART_1_DARK = '#3B82F6' // rgb(59 130 246) — blue-500, --chart-1 no .dark

interface DistributionRow {
  name: string
  count: number
}

function buildDistribution(
  assignments: ScheduleAssignmentDto[],
): DistributionRow[] {
  const countByName = new Map<string, number>()
  for (const assignment of assignments) {
    countByName.set(
      assignment.userName,
      (countByName.get(assignment.userName) ?? 0) + 1,
    )
  }
  return [...countByName.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
}

interface ScheduleDistributionChartProps {
  assignments: ScheduleAssignmentDto[]
}

/**
 * Barra horizontal com o total de linhas por pessoa no período filtrado —
 * ajuda o editor a enxergar visualmente se o rodízio está distribuindo de
 * forma justa. Só renderiza com dado (sem chart vazio) — ver skill dataviz,
 * "choosing a form": um chart sem dado nenhum não é uma forma válida, é
 * melhor omitir do que mostrar eixo vazio.
 */
export function ScheduleDistributionChart({
  assignments,
}: ScheduleDistributionChartProps) {
  const theme = useThemeStore((state) => state.theme)
  // Slate (token --border/--muted, ver src/index.css) — eram valores zinc
  // desatualizados da Fase 1, nunca migrados quando a Fase 2 recalibrou os
  // tokens pra slate (dívida sinalizada em specs/charts-and-metrics.md,
  // corrigida agora nesta tela).
  const gridColor = theme === 'dark' ? '#1E293B' : '#E2E8F0' // --border
  const tickColor = theme === 'dark' ? '#94A3B8' : '#64748B' // --muted
  const barColor = theme === 'dark' ? CHART_1_DARK : CHART_1_LIGHT

  const data = buildDistribution(assignments)
  if (data.length === 0) return null

  return (
    <Card
      className="group overflow-hidden rounded-xl border-t-[3px] border-border shadow-sm transition-shadow hover:shadow-md"
      style={{ borderTopColor: MODULE_ACCENT_COLOR }}
    >
      <SectionCardHeader
        icon={BarChart3}
        accentColor={MODULE_ACCENT_COLOR}
        title="Distribuição por pessoa"
        description="Total de linhas escaladas por pessoa no período filtrado — ajuda a enxergar se o rodízio está distribuindo de forma justa."
      />
      <CardContent>
        <div style={{ height: Math.max(160, data.length * 40) }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              layout="vertical"
              margin={{ top: 4, right: 16, bottom: 4, left: 4 }}
            >
              <CartesianGrid
                horizontal={false}
                stroke={gridColor}
                strokeDasharray="3 3"
              />
              <XAxis
                type="number"
                allowDecimals={false}
                tick={{ fill: tickColor, fontSize: 12 }}
                axisLine={{ stroke: gridColor }}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={120}
                tick={{ fill: tickColor, fontSize: 12 }}
                axisLine={{ stroke: gridColor }}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: gridColor, opacity: 0.3 }}
                contentStyle={{
                  backgroundColor: theme === 'dark' ? '#0F172A' : '#FFFFFF', // --surface
                  border: `1px solid ${gridColor}`,
                  borderRadius: 6,
                  fontSize: 12,
                }}
                formatter={(value: number) => [
                  `${value} escalação(ões)`,
                  undefined,
                ]}
              />
              <Bar dataKey="count" fill={barColor} radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}
