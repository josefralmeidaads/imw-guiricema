import {
  Button,
  cn,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@imw/ui-kit'
import { CalendarDays, CalendarRange } from 'lucide-react'

export type LouvorNotifyScope = 'month' | 'service-date'

export interface LouvorServiceDateOption {
  /** `YYYY-MM-DD` — mesma chave usada no agrupamento da tabela. */
  value: string
  /** Ex.: "02/08/2026 -- domingo". */
  label: string
  /** Quantas pessoas estao escaladas nesse culto — ajuda a escolher sem
   *  precisar fechar o dialogo e conferir a tabela. */
  peopleCount: number
}

export interface LouvorNotifyScopeSelectorProps {
  scope: LouvorNotifyScope
  onScopeChange: (scope: LouvorNotifyScope) => void
  serviceDate: string
  onServiceDateChange: (serviceDate: string) => void
  /** Cultos com escala lancada no mes filtrado — derivado do que a tela ja'
   *  carregou, sem nenhuma chamada de API extra. */
  options: LouvorServiceDateOption[]
  periodLabel: string
}

/**
 * "Mes inteiro" vs. "Um culto so'" — escopo do envio de Louvor (ver
 * `serviceDate` em `notifyLouvorScheduleWhatsAppSchema`). Ortogonal ao modo
 * de envio: os 4 modos (individual / completa p/ numero / completa p/ todos
 * / grupo) funcionam nos dois escopos.
 *
 * Motivacao real: quando a escala de um domingo muda, o gestor quer avisar
 * so' quem toca naquele dia — despejar o mes inteiro no grupo por causa de
 * uma troca pontual gera ruido e confusao sobre qual versao vale.
 *
 * Sem cultos no mes o seletor nao aparece: nao ha' o que recortar, e um
 * `Select` vazio so' confundiria (ver "Estados de UI obrigatorios",
 * CLAUDE.md raiz).
 */
export function LouvorNotifyScopeSelector({
  scope,
  onScopeChange,
  serviceDate,
  onServiceDateChange,
  options,
  periodLabel,
}: LouvorNotifyScopeSelectorProps) {
  if (options.length === 0) return null

  const scopeOptions: {
    value: LouvorNotifyScope
    label: string
    description: string
    icon: typeof CalendarRange
  }[] = [
    {
      value: 'month',
      label: `Mês inteiro`,
      description: `Todos os cultos de ${periodLabel}.`,
      icon: CalendarRange,
    },
    {
      value: 'service-date',
      label: 'Um culto só',
      description: 'Apenas o culto que você escolher abaixo.',
      icon: CalendarDays,
    },
  ]

  return (
    <div className="flex flex-col gap-3">
      <Label>Período</Label>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {scopeOptions.map((option) => {
          const Icon = option.icon
          const active = scope === option.value
          return (
            <Button
              key={option.value}
              type="button"
              variant="outline"
              aria-pressed={active}
              onClick={() => onScopeChange(option.value)}
              className={cn(
                'h-auto flex-col items-start gap-2 rounded-xl border px-5 py-4 text-left font-normal transition-colors',
                active
                  ? 'border-info/50 bg-info/10 text-ink'
                  : 'border-border bg-surface text-ink hover:bg-subtle',
              )}
            >
              <span className="flex items-center gap-2 text-base font-semibold">
                <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                {option.label}
              </span>
              <span className="text-sm text-muted">{option.description}</span>
            </Button>
          )
        })}
      </div>

      {scope === 'service-date' ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="louvor-notify-service-date">Culto</Label>
          <Select value={serviceDate} onValueChange={onServiceDateChange}>
            <SelectTrigger id="louvor-notify-service-date">
              <SelectValue placeholder="Selecione o culto" />
            </SelectTrigger>
            <SelectContent>
              {options.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label} — {option.peopleCount} pessoa(s)
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}
    </div>
  )
}

/** O botão "Continuar" só libera com um culto escolhido quando o escopo é
 *  "um culto só" — mesma filosofia de `isValidTemplateChoice`: a regra do
 *  backend (`.refine` de `serviceDate`) aparece antes do 400. */
export function isValidLouvorScope(
  scope: LouvorNotifyScope,
  serviceDate: string,
): boolean {
  return scope === 'month' || serviceDate.length > 0
}
