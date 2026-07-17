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
import { LOUVOR_MODULE_ACCENT_COLOR } from '../lib/louvor-colors'
import type { LouvorScheduleAssignmentDto } from '../louvor-types'
import { SectionCardHeader } from './section-card-header'

/** Cor das barras derivada do token `chart-4` (âmbar) -- diferente do
 *  `chart-1` (azul) usado por Mídia, pra dar identidade visual própria ao
 *  submenu Louvor (ver `LOUVOR_MODULE_ACCENT_COLOR`, mesma família âmbar).
 *  Recharts não herda `.dark` (SVG/inline style), então o valor por tema
 *  precisa ser explícito -- mesmo racional de schedule-distribution-chart.tsx
 *  (Mídia). */
const CHART_4_LIGHT = '#D97706' // rgb(217 119 6) — amber-600, --chart-4 no :root
const CHART_4_DARK = '#FBBF24' // rgb(251 191 36) — amber-400, --chart-4 no .dark

interface DistributionRow {
  name: string
  count: number
}

function buildDistribution(
  assignments: LouvorScheduleAssignmentDto[],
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

interface LouvorScheduleDistributionChartProps {
  assignments: LouvorScheduleAssignmentDto[]
}

/**
 * Sibling de schedule-distribution-chart.tsx (Mídia) -- barra horizontal com
 * o total de linhas por pessoa no período filtrado (todas as posições
 * somadas). Só renderiza com dado (ver skill dataviz).
 */
export function LouvorScheduleDistributionChart({
  assignments,
}: LouvorScheduleDistributionChartProps) {
  const theme = useThemeStore((state) => state.theme)
  const gridColor = theme === 'dark' ? '#1E293B' : '#E2E8F0' // --border
  const tickColor = theme === 'dark' ? '#94A3B8' : '#64748B' // --muted
  const barColor = theme === 'dark' ? CHART_4_DARK : CHART_4_LIGHT

  const data = buildDistribution(assignments)
  if (data.length === 0) return null

  return (
    <Card
      className="group overflow-hidden rounded-xl border-t-[3px] border-border shadow-sm transition-shadow hover:shadow-md"
      style={{ borderTopColor: LOUVOR_MODULE_ACCENT_COLOR }}
    >
      <SectionCardHeader
        icon={BarChart3}
        accentColor={LOUVOR_MODULE_ACCENT_COLOR}
        title="Distribuição por pessoa"
        description="Total de posições escaladas por pessoa no período filtrado -- ajuda a enxergar se o rodízio está distribuindo de forma justa."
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
                  `${value} posição(ões)`,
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
