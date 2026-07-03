import { GitCompare } from 'lucide-react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@imw/ui-kit'
import { useFinanceiroUiStore } from '../store'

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

/** Últimos ~3 anos + ano atual, usado tanto no filtro do dashboard quanto no de lançamentos. */
function buildYearOptions(): number[] {
  const currentYear = new Date().getFullYear()
  return [currentYear, currentYear - 1, currentYear - 2, currentYear - 3]
}

const YEAR_OPTIONS = buildYearOptions()

/** Filtro de mês/ano + toggle de comparativo — compartilhado entre a aba "Visão geral" e a aba "Lançamentos". */
export function MonthYearFilter() {
  const selectedMonth = useFinanceiroUiStore((state) => state.selectedMonth)
  const selectedYear = useFinanceiroUiStore((state) => state.selectedYear)
  const setSelectedPeriod = useFinanceiroUiStore((state) => state.setSelectedPeriod)
  const compareWithPreviousMonth = useFinanceiroUiStore((state) => state.compareWithPreviousMonth)
  const toggleCompareWithPreviousMonth = useFinanceiroUiStore(
    (state) => state.toggleCompareWithPreviousMonth,
  )

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Select
        value={String(selectedMonth)}
        onValueChange={(value) => setSelectedPeriod(Number(value), selectedYear)}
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
        onValueChange={(value) => setSelectedPeriod(selectedMonth, Number(value))}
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

      <button
        type="button"
        onClick={toggleCompareWithPreviousMonth}
        aria-pressed={compareWithPreviousMonth}
        className={
          'flex items-center gap-2 rounded-sm border px-4 py-2.5 text-sm font-medium transition-colors' +
          (compareWithPreviousMonth
            ? ' border-ink bg-ink text-white'
            : ' border-border bg-surface text-ink hover:bg-subtle')
        }
      >
        <GitCompare size={16} strokeWidth={1.75} aria-hidden="true" />
        Comparar com mês anterior
      </button>
    </div>
  )
}
