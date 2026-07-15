import { ptBR } from 'date-fns/locale/pt-BR'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { type ComponentProps } from 'react'
import { DayPicker } from 'react-day-picker'

import { cn } from '../lib/cn'

export type CalendarProps = ComponentProps<typeof DayPicker>

const navButtonClass = cn(
  'text-muted hover:bg-subtle hover:text-ink',
  'focus-visible:ring-ink/20 focus:outline-none focus-visible:ring-2',
  'inline-flex h-7 w-7 items-center justify-center rounded-full border-transparent bg-transparent transition-colors',
  'disabled:pointer-events-none disabled:opacity-50',
)

const dayClass = cn(
  'text-ink hover:bg-subtle inline-flex h-9 w-9 items-center justify-center rounded-full text-sm font-normal transition-colors',
  'focus-visible:ring-ink/20 focus:outline-none focus-visible:ring-2',
  'aria-selected:opacity-100',
)

/**
 * Calendário de seleção de data (`react-day-picker`) — base do `DatePicker`
 * (Fase 1) e refinado na Fase 3 (ver specs/admin-native-controls-to-shadcn.md)
 * pra bater com a referência visual do preset shadcn.io: dia selecionado
 * agora é um círculo sólido `bg-primary`/`text-primary-foreground` (mesmo
 * par de tokens azul do preset já usado por `info`/`chart-1`, ver
 * apps/admin/CLAUDE.md — "Tema"; consumido só pelo admin hoje, mesmo
 * precedente dos tokens `chart-1..5`, que também não são definidos no
 * `tailwind.config.js` do site), dia atual (não selecionado) usa
 * `bg-subtle`, dias de outro mês ficam com opacidade reduzida
 * (`opacity-50`). Locale pt-BR fixo (único idioma do admin/site). Navegação
 * por mês com `ChevronLeft`/`ChevronRight` (lucide-react,
 * `strokeWidth={1.75}` — padrão do projeto), botões sem borda/caixa (só o
 * ícone, hover sutil) pra bater com a referência. Teclado e foco visível vêm
 * do `react-day-picker` (grid nativo com roving tabindex) +
 * `focus-visible:ring-ink/20` nos dias e nos botões de navegação.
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
        caption_label: 'text-ink text-sm font-semibold',
        nav: 'flex items-center gap-1',
        nav_button: navButtonClass,
        nav_button_previous: 'absolute left-1',
        nav_button_next: 'absolute right-1',
        table: 'w-full border-collapse space-y-1',
        head_row: 'flex',
        head_cell: 'text-muted w-9 text-[0.8rem] font-normal',
        row: 'mt-2 flex w-full',
        cell: 'relative p-0 text-center text-sm focus-within:relative focus-within:z-20',
        day: dayClass,
        day_selected:
          'bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground',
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
