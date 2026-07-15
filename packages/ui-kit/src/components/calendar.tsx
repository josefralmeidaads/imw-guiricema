import { ptBR } from 'date-fns/locale/pt-BR'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { type ComponentProps } from 'react'
import { DayPicker } from 'react-day-picker'

import { cn } from '../lib/cn'

export type CalendarProps = ComponentProps<typeof DayPicker>

const navButtonClass = cn(
  'border-border bg-surface text-muted hover:bg-subtle hover:text-ink',
  'focus-visible:ring-ink/20 focus:outline-none focus-visible:ring-2',
  'inline-flex h-7 w-7 items-center justify-center rounded-sm border transition-colors',
  'disabled:pointer-events-none disabled:opacity-50',
)

const dayClass = cn(
  'text-ink hover:bg-subtle inline-flex h-8 w-8 items-center justify-center rounded-sm text-sm font-normal transition-colors',
  'focus-visible:ring-ink/20 focus:outline-none focus-visible:ring-2',
  'aria-selected:opacity-100',
)

/**
 * Calendário de seleção de data (`react-day-picker`) — base do futuro
 * `DatePicker` (Fase 1, ver specs/admin-native-controls-to-shadcn.md). Só
 * tokens semânticos: dia selecionado usa `bg-ink`/`text-bg` (o par de tokens
 * neutros que já são opostos entre si nos dois temas, mesmo raciocínio do
 * estado marcado de `Checkbox` neste pacote), dia atual usa `bg-subtle`,
 * dias de outro mês ficam com opacidade reduzida (`opacity-50`). Locale
 * pt-BR fixo (único idioma do admin/site). Navegação por mês com
 * `ChevronLeft`/`ChevronRight` (lucide-react, `strokeWidth={1.75}` — padrão
 * do projeto). Teclado e foco visível vêm do `react-day-picker` (grid nativo
 * com roving tabindex) + `focus-visible:ring-ink/20` nos dias e nos botões
 * de navegação.
 */
export function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  ...props
}: CalendarProps) {
  return (
    <DayPicker
      locale={ptBR}
      showOutsideDays={showOutsideDays}
      className={cn('p-3', className)}
      classNames={{
        months: 'flex flex-col sm:flex-row gap-2',
        month: 'flex flex-col gap-4',
        caption: 'relative flex w-full items-center justify-center pt-1',
        caption_label: 'text-ink text-sm font-medium',
        nav: 'flex items-center gap-1',
        nav_button: navButtonClass,
        nav_button_previous: 'absolute left-1',
        nav_button_next: 'absolute right-1',
        table: 'w-full border-collapse space-y-1',
        head_row: 'flex',
        head_cell: 'text-muted w-8 rounded-md text-[0.8rem] font-normal',
        row: 'mt-2 flex w-full',
        cell: 'relative p-0 text-center text-sm focus-within:relative focus-within:z-20 [&:has([aria-selected])]:bg-subtle',
        day: dayClass,
        day_selected:
          'bg-ink text-bg hover:bg-ink hover:text-bg focus:bg-ink focus:text-bg',
        day_today: 'bg-subtle text-ink font-semibold',
        day_outside: 'text-muted opacity-50 aria-selected:opacity-30',
        day_disabled: 'text-muted opacity-50',
        day_hidden: 'invisible',
        ...classNames,
      }}
      components={{
        IconLeft: () => (
          <ChevronLeft
            className="h-4 w-4"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        ),
        IconRight: () => (
          <ChevronRight
            className="h-4 w-4"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        ),
      }}
      {...props}
    />
  )
}
