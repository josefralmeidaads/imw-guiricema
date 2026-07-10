import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@imw/ui-kit'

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

export function MonthYearFilter() {
  const selectedMonth = useEscalacoesUiStore((state) => state.selectedMonth)
  const selectedYear = useEscalacoesUiStore((state) => state.selectedYear)
  const setSelectedPeriod = useEscalacoesUiStore(
    (state) => state.setSelectedPeriod,
  )

  return (
    <div className="flex flex-wrap items-center gap-3">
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
  )
}
