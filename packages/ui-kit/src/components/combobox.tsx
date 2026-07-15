import { Check, ChevronsUpDown, Search } from 'lucide-react'
import { useId, useMemo, useState } from 'react'

import { cn } from '../lib/cn'
import { Popover, PopoverContent, PopoverTrigger } from './popover'

export interface ComboboxOption {
  value: string
  label: string
}

export interface ComboboxProps {
  id?: string
  options: ComboboxOption[]
  value: string | undefined
  onChange: (value: string) => void
  placeholder?: string
  searchPlaceholder?: string
  emptyText?: string
  disabled?: boolean
  'aria-invalid'?: boolean
}

/**
 * Select com busca (Popover + lista filtrada) — pro caso em que um `Select`
 * comum vira difícil de rolar visualmente por ter dezenas de opções (Fase 4,
 * ver specs/admin-native-controls-to-shadcn.md — candidato real encontrado:
 * "Post vinculado" do carousel, lista não-paginada que só cresce). Mesmo
 * padrão de trigger `role="combobox"` do `DatePicker`
 * (`apps/admin/src/components/date-picker.tsx`) — sem `cmdk`, filtro local
 * simples por `includes`, consistente com o resto do projeto (sem
 * dependência nova pesada pra um caso de uso simples).
 */
export function Combobox({
  id,
  options,
  value,
  onChange,
  placeholder = 'Selecionar…',
  searchPlaceholder = 'Buscar…',
  emptyText = 'Nenhum resultado encontrado.',
  disabled,
  'aria-invalid': ariaInvalid,
}: ComboboxProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const contentId = useId()

  const selected = options.find((option) => option.value === value)

  const filteredOptions = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    if (!normalizedQuery) return options
    return options.filter((option) =>
      option.label.toLowerCase().includes(normalizedQuery),
    )
  }, [options, query])

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setQuery('')
      }}
    >
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-controls={contentId}
          disabled={disabled}
          aria-invalid={ariaInvalid}
          className={cn(
            'border-border bg-surface text-ink hover:bg-subtle flex h-10 w-full items-center justify-between gap-2 rounded-sm border px-3 text-left text-sm transition-colors',
            'focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50',
            !selected && 'text-muted',
          )}
        >
          <span className="truncate">
            {selected ? selected.label : placeholder}
          </span>
          <ChevronsUpDown
            className="text-muted h-4 w-4 shrink-0"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </button>
      </PopoverTrigger>
      <PopoverContent
        id={contentId}
        className="w-[--radix-popover-trigger-width] p-0"
        align="start"
      >
        <div className="border-border flex items-center gap-2 border-b px-3 py-2">
          <Search
            className="text-muted h-4 w-4 shrink-0"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={searchPlaceholder}
            className="text-ink placeholder:text-muted w-full bg-transparent text-sm outline-none"
          />
        </div>
        <div className="max-h-64 overflow-y-auto p-1">
          {filteredOptions.length === 0 ? (
            <p className="text-muted px-2 py-3 text-center text-sm">
              {emptyText}
            </p>
          ) : (
            filteredOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  onChange(option.value)
                  setOpen(false)
                  setQuery('')
                }}
                className={cn(
                  'text-ink hover:bg-subtle flex w-full cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm transition-colors outline-none',
                )}
              >
                <Check
                  className={cn(
                    'h-3.5 w-3.5 shrink-0',
                    option.value === value ? 'opacity-100' : 'opacity-0',
                  )}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span className="truncate">{option.label}</span>
              </button>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
