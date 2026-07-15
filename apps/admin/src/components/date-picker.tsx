import { Calendar, Popover, PopoverContent, PopoverTrigger } from '@imw/ui-kit'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale/pt-BR'
import { CalendarDays } from 'lucide-react'
import { useId, useState } from 'react'

export interface DatePickerProps {
  id?: string
  value: Date | undefined
  onChange: (date: Date | undefined) => void
  placeholder?: string
  disabled?: boolean
  'aria-invalid'?: boolean
}

/**
 * Datas trafegam pelo app como `Date` ancorado em meia-noite UTC (mesmo
 * contrato do `z.coerce.date()` em `packages/shared/schemas/escalacoes.ts` e
 * `financeiro.ts`, e da conversão `getUTCFullYear/getUTCMonth/getUTCDate` já
 * usada em `modules/financeiro/lib/format-date.ts`). O `Calendar`
 * (`react-day-picker`) opera em tempo LOCAL — sem essa conversão, alguém em
 * fuso negativo (Brasil, UTC-3) veria o dia selecionado destacado errado, ou
 * pior, mudaria a data persistida ao reabrir o formulário. Por isso toda
 * troca de representação passa por estas duas funções, nunca `toISOString`/
 * `new Date(string)` direto.
 */
function toUtcMidnight(localDate: Date): Date {
  return new Date(
    Date.UTC(
      localDate.getFullYear(),
      localDate.getMonth(),
      localDate.getDate(),
    ),
  )
}

function fromUtcMidnight(utcDate: Date): Date {
  return new Date(
    utcDate.getUTCFullYear(),
    utcDate.getUTCMonth(),
    utcDate.getUTCDate(),
  )
}

/**
 * DatePicker (Popover + Calendar do `@imw/ui-kit`) — substitui
 * `<input type="date">` nativo nos Sheets de formulário (ver
 * specs/admin-native-controls-to-shadcn.md, Fase 1). `value`/`onChange`
 * sempre em `Date` UTC-meia-noite, mesmo formato que o input nativo produzia
 * via `new Date(event.target.value)` — troca de controle, não de contrato.
 */
export function DatePicker({
  id,
  value,
  onChange,
  placeholder = 'Selecionar data',
  disabled,
  'aria-invalid': ariaInvalid,
}: DatePickerProps) {
  const localValue = value ? fromUtcMidnight(value) : undefined
  const [open, setOpen] = useState(false)
  const contentId = useId()

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-controls={contentId}
          disabled={disabled}
          aria-invalid={ariaInvalid}
          className={
            'flex h-10 w-full items-center gap-2 rounded-sm border border-border bg-surface px-3 text-left text-sm text-ink transition-colors hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50' +
            (localValue ? '' : ' text-muted')
          }
        >
          <CalendarDays
            className="h-4 w-4 shrink-0"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          {localValue
            ? format(localValue, "dd 'de' MMMM 'de' yyyy", { locale: ptBR })
            : placeholder}
        </button>
      </PopoverTrigger>
      <PopoverContent id={contentId} className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={localValue}
          {...(localValue ? { defaultMonth: localValue } : {})}
          locale={ptBR}
          onSelect={(date) => onChange(date ? toUtcMidnight(date) : undefined)}
        />
      </PopoverContent>
    </Popover>
  )
}
