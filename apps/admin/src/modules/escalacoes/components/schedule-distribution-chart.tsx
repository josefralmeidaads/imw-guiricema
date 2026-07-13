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

/** Uma única cor de acento pra todas as barras — o eixo Y já identifica cada
 * pessoa, então cor-por-pessoa só adicionaria ruído (ver skill dataviz,
 * "color follows the entity" — aqui a entidade é o rótulo, não a barra).
 * Mesmo acento do header do módulo (ver lib/colors.ts). */
const BAR_COLOR = MODULE_ACCENT_COLOR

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
  const gridColor = theme === 'dark' ? '#3F3F46' : '#E4E4E7'
  const tickColor = theme === 'dark' ? '#A1A1AA' : '#71717A'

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
                  backgroundColor: theme === 'dark' ? '#18181B' : '#FFFFFF',
                  border: `1px solid ${gridColor}`,
                  borderRadius: 6,
                  fontSize: 12,
                }}
                formatter={(value: number) => [
                  `${value} escalação(ões)`,
                  undefined,
                ]}
              />
              <Bar dataKey="count" fill={BAR_COLOR} radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}
