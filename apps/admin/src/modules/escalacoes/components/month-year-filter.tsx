import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
} from '@imw/ui-kit'
import { Calendar } from 'lucide-react'

import { MODULE_ACCENT_COLOR } from '../lib/colors'
import { useEscalacoesUiStore } from '../store'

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

/** Últimos ~3 anos + ano atual — mesmo critério de modules/financeiro/components/month-year-filter.tsx. */
function buildYearOptions(): number[] {
  const currentYear = new Date().getFullYear()
  return [currentYear, currentYear - 1, currentYear - 2, currentYear - 3]
}

const YEAR_OPTIONS = buildYearOptions()

/**
 * Filtro de período — agrupado num único card com ícone de acento (mesmo
 * padrão de `SectionCardHeader`, reaproveitando `MODULE_ACCENT_COLOR`) em vez
 * de dois `Select` soltos sem contexto visual (polimento 2026-07-13, pedido
 * do usuário após ver a tela em produção). Puramente visual — nenhuma
 * mudança de comportamento: mesmos dois `Select` controlados pelo mesmo
 * `useEscalacoesUiStore`.
 */
export function MonthYearFilter() {
  const selectedMonth = useEscalacoesUiStore((state) => state.selectedMonth)
  const selectedYear = useEscalacoesUiStore((state) => state.selectedYear)
  const setSelectedPeriod = useEscalacoesUiStore(
    (state) => state.setSelectedPeriod,
  )

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface p-3 shadow-sm transition-shadow hover:shadow-md">
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg shadow-sm"
        style={{
          backgroundColor: `${MODULE_ACCENT_COLOR}1F`,
          color: MODULE_ACCENT_COLOR,
        }}
        aria-hidden="true"
      >
        <Calendar size={18} strokeWidth={1.75} />
      </span>

      <Separator orientation="vertical" className="h-6" />

      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={String(selectedMonth)}
          onValueChange={(value) =>
            setSelectedPeriod(Number(value), selectedYear)
          }
        >
          <SelectTrigger
            className="w-44 transition-colors hover:border-ink/30"
            aria-label="Mês"
          >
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
          <SelectTrigger
            className="w-28 transition-colors hover:border-ink/30"
            aria-label="Ano"
          >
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
