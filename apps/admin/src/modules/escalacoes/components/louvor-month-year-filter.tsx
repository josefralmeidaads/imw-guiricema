import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
} from '@imw/ui-kit'
import { Calendar } from 'lucide-react'

import { LOUVOR_MODULE_ACCENT_COLOR } from '../lib/louvor-colors'
import { MONTHS } from '../lib/months'
import { useLouvorEscalacoesUiStore } from '../louvor-store'

/** Últimos ~3 anos + ano atual — mesmo critério de month-year-filter.tsx
 *  (Mídia)/modules/financeiro. */
function buildYearOptions(): number[] {
  const currentYear = new Date().getFullYear()
  return [currentYear, currentYear - 1, currentYear - 2, currentYear - 3]
}

const YEAR_OPTIONS = buildYearOptions()

/**
 * Sibling de month-year-filter.tsx (Mídia) -- mesmo padrão visual (card com
 * ícone de acento), estado TOTALMENTE separado (`useLouvorEscalacoesUiStore`)
 * e acento próprio (`LOUVOR_MODULE_ACCENT_COLOR`, âmbar).
 */
export function LouvorMonthYearFilter() {
  const selectedMonth = useLouvorEscalacoesUiStore(
    (state) => state.selectedMonth,
  )
  const selectedYear = useLouvorEscalacoesUiStore((state) => state.selectedYear)
  const setSelectedPeriod = useLouvorEscalacoesUiStore(
    (state) => state.setSelectedPeriod,
  )

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface p-3 shadow-sm transition-shadow hover:shadow-md">
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg shadow-sm"
        style={{
          backgroundColor: `${LOUVOR_MODULE_ACCENT_COLOR}1F`,
          color: LOUVOR_MODULE_ACCENT_COLOR,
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
