import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@imw/ui-kit'
import { Calendar } from 'lucide-react'

import { VISITS_ACCENT_COLOR } from '../lib/colors'
import { useAnalyticsUiStore } from '../store'

const MONTHS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
]

/** Últimos ~3 anos + ano atual — mesmo critério de
 * `modules/financeiro/components/month-year-filter.tsx` e
 * `modules/escalacoes/components/month-year-filter.tsx`, duplicado aqui (não
 * importado de outro módulo, ver specs/analytics-admin-dashboard.md). */
function buildYearOptions(): number[] {
  const currentYear = new Date().getFullYear()
  return [currentYear, currentYear - 1, currentYear - 2, currentYear - 3]
}

const YEAR_OPTIONS = buildYearOptions()

/** Filtro de mês/ano — mesmo padrão visual "card com ícone de acento" de
 * `modules/escalacoes/components/month-year-filter.tsx`. Trocar o período
 * aqui recarrega os 3 blocos da tela (KPIs, gráfico, mais clicado), cada um
 * com seu próprio skeleton (ver `analytics-page.tsx`). */
export function PeriodFilter() {
  const selectedMonth = useAnalyticsUiStore((state) => state.selectedMonth)
  const selectedYear = useAnalyticsUiStore((state) => state.selectedYear)
  const setSelectedPeriod = useAnalyticsUiStore(
    (state) => state.setSelectedPeriod,
  )

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface p-3 shadow-sm transition-shadow hover:shadow-md">
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg shadow-sm"
        style={{
          backgroundColor: `${VISITS_ACCENT_COLOR}1F`,
          color: VISITS_ACCENT_COLOR,
        }}
        aria-hidden="true"
      >
        <Calendar size={18} strokeWidth={1.75} />
      </span>

      <div className="flex flex-wrap items-center gap-2 border-l border-border pl-3">
        <Select
          value={String(selectedMonth)}
          onValueChange={(value) =>
            setSelectedPeriod(Number(value), selectedYear)
          }
        >
          <SelectTrigger className="w-44" aria-label="Mês">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MONTHS.map((label, index) => (
              <SelectItem key={label} value={String(index + 1)}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={String(selectedYear)}
          onValueChange={(value) =>
            setSelectedPeriod(selectedMonth, Number(value))
          }
        >
          <SelectTrigger className="w-28" aria-label="Ano">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {YEAR_OPTIONS.map((year) => (
              <SelectItem key={year} value={String(year)}>
                {year}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}
