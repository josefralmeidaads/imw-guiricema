import type {
  EligibleLouvorUserDto,
  LouvorBaseFunction,
  LouvorDateExclusionDto,
  LouvorInstrument,
  LouvorPersonCapabilityAssignment,
} from '@imw/shared'
import {
  Button,
  Checkbox,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  toast,
} from '@imw/ui-kit'
import {
  Ban,
  CalendarOff,
  type LucideIcon,
  Mic2,
  Plus,
  Settings2,
  Trash2,
  Users,
} from 'lucide-react'
import { type ReactNode, useEffect, useMemo, useState } from 'react'

import { DatePicker } from '../../../components/date-picker'
import { LOUVOR_MODULE_ACCENT_COLOR } from '../lib/louvor-colors'
import { formatServiceDateWithWeekday } from '../lib/louvor-schedule-format'
import { MONTHS } from '../lib/months'

/** Header compacto de seção pra dentro do Sheet -- sibling privado do
 *  equivalente em generate-schedule-sheet.tsx (Mídia), duplicado de
 *  propósito (arquivo/estado local próprios). */
function SheetSectionHeader({
  icon: Icon,
  title,
}: {
  icon: LucideIcon
  title: string
}) {
  return (
    <div className="flex items-center gap-2.5">
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg shadow-sm"
        style={{
          backgroundColor: `${LOUVOR_MODULE_ACCENT_COLOR}1F`,
          color: LOUVOR_MODULE_ACCENT_COLOR,
        }}
        aria-hidden="true"
      >
        <Icon size={16} strokeWidth={1.75} />
      </span>
      <h3 className="text-sm font-medium text-ink">{title}</h3>
    </div>
  )
}

function SheetSection({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-subtle p-4 shadow-sm transition-shadow hover:shadow-md motion-reduce:transition-none">
      {children}
    </div>
  )
}

const FUNCTION_OPTIONS: { value: LouvorBaseFunction; label: string }[] = [
  { value: 'vocal', label: 'Vocal' },
  { value: 'back_vocal', label: 'Back Vocal' },
  { value: 'instrumental', label: 'Instrumental' },
]

const INSTRUMENT_OPTIONS: { value: LouvorInstrument; label: string }[] = [
  { value: 'bateria', label: 'Bateria' },
  { value: 'guitarra', label: 'Guitarra' },
  { value: 'contra_baixo', label: 'Contrabaixo' },
  { value: 'teclado', label: 'Teclado' },
  { value: 'violao', label: 'Violão' },
  { value: 'violao_aux', label: 'Violão (Auxiliar)' },
]

/** Sentinela pro Select — Radix não aceita `value=""` num SelectItem. */
const AUTO_VALUE = '__auto__'

interface CapabilityEdit {
  functions: LouvorBaseFunction[]
  instruments: LouvorInstrument[]
  isMinistrante: boolean
  ministranteFirstSundayOfMonth: boolean
}

function toCapabilityEdit(user: EligibleLouvorUserDto): CapabilityEdit {
  return {
    functions: user.functions,
    instruments: user.instruments,
    isMinistrante: user.isMinistrante,
    ministranteFirstSundayOfMonth: user.ministranteFirstSundayOfMonth,
  }
}

/** Uma linha da lista de exclusão de geração automática por pessoa+DATA
 *  ESPECÍFICA (novo, não existe em Mídia — ver spec, regra 4). */
interface DateExclusionRow {
  key: string
  date: Date | undefined
  userId: string
}

function createEmptyDateExclusionRow(): DateExclusionRow {
  return { key: crypto.randomUUID(), date: undefined, userId: AUTO_VALUE }
}

interface GenerateLouvorScheduleSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  eligibleUsers: EligibleLouvorUserDto[]
  month: number
  year: number
  onConfirm: (
    capabilities: LouvorPersonCapabilityAssignment[],
    extraSaturdayDates: Date[],
    overwrite: boolean,
    dateExclusions: LouvorDateExclusionDto[],
    ministrantePinFirstSunday: string | undefined,
  ) => Promise<void>
}

/**
 * Sibling de GenerateScheduleSheet (Mídia) -- passo de confirmação exigido
 * antes de toda geração automática de Louvor (ver
 * specs/escalacoes-louvor-rodizio.md, "Capacidade por pessoa"). Diferenças
 * de negócio em relação a Mídia: capacidade é multi-seleção (funções +
 * instrumentos, não um único enum), não existe pareamento inicial nem
 * "gerar a partir de hoje", e existem duas seções NOVAS (exclusão por
 * pessoa+data específica, pin de ministrante do 1º domingo do mês).
 */
export function GenerateLouvorScheduleSheet({
  open,
  onOpenChange,
  eligibleUsers,
  month,
  year,
  onConfirm,
}: GenerateLouvorScheduleSheetProps) {
  const [capabilityByUser, setCapabilityByUser] = useState<
    Record<string, CapabilityEdit>
  >({})
  const [saturdayDates, setSaturdayDates] = useState<(Date | undefined)[]>([])
  const [overwrite, setOverwrite] = useState(false)
  const [exclusionRows, setExclusionRows] = useState<DateExclusionRow[]>([])
  const [ministrantePin, setMinistrantePin] = useState(AUTO_VALUE)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    setCapabilityByUser(
      Object.fromEntries(
        eligibleUsers.map((user) => [user.id, toCapabilityEdit(user)]),
      ),
    )
    setSaturdayDates([])
    setOverwrite(false)
    setExclusionRows([])
    const preselected = eligibleUsers.find(
      (user) => user.isMinistrante && user.ministranteFirstSundayOfMonth,
    )
    setMinistrantePin(preselected?.id ?? AUTO_VALUE)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só precisa re-sincronizar quando o Sheet abre
  }, [open])

  function updateCapability(
    userId: string,
    patch: Partial<CapabilityEdit>,
  ): void {
    setCapabilityByUser((prev) => {
      const current =
        prev[userId] ??
        toCapabilityEdit(
          eligibleUsers.find((user) => user.id === userId) ?? {
            id: userId,
            name: '',
            functions: [],
            instruments: [],
            isMinistrante: false,
            ministranteFirstSundayOfMonth: false,
          },
        )
      return { ...prev, [userId]: { ...current, ...patch } }
    })
  }

  function toggleFunction(userId: string, fn: LouvorBaseFunction): void {
    const current = capabilityByUser[userId]
    const has = current?.functions.includes(fn) ?? false
    const nextFunctions = has
      ? (current?.functions.filter((f) => f !== fn) ?? [])
      : [...(current?.functions ?? []), fn]
    const patch: Partial<CapabilityEdit> = { functions: nextFunctions }
    if (fn === 'instrumental' && has) patch.instruments = []
    updateCapability(userId, patch)
  }

  function toggleInstrument(
    userId: string,
    instrument: LouvorInstrument,
  ): void {
    const current = capabilityByUser[userId]
    const has = current?.instruments.includes(instrument) ?? false
    const nextInstruments = has
      ? (current?.instruments.filter((i) => i !== instrument) ?? [])
      : [...(current?.instruments ?? []), instrument]
    updateCapability(userId, { instruments: nextInstruments })
  }

  function toggleIsMinistrante(userId: string): void {
    const current = capabilityByUser[userId]
    const next = !(current?.isMinistrante ?? false)
    updateCapability(userId, {
      isMinistrante: next,
      ministranteFirstSundayOfMonth: next
        ? (current?.ministranteFirstSundayOfMonth ?? false)
        : false,
    })
  }

  function toggleMinistranteFirstSunday(userId: string): void {
    const current = capabilityByUser[userId]
    updateCapability(userId, {
      ministranteFirstSundayOfMonth: !(
        current?.ministranteFirstSundayOfMonth ?? false
      ),
    })
  }

  function updateExclusionRow(
    rowKey: string,
    patch: Partial<DateExclusionRow>,
  ): void {
    setExclusionRows((prev) =>
      prev.map((row) => (row.key === rowKey ? { ...row, ...patch } : row)),
    )
  }

  const ministranteCandidates = useMemo(
    () =>
      eligibleUsers.filter(
        (user) =>
          capabilityByUser[user.id]?.isMinistrante ?? user.isMinistrante,
      ),
    [eligibleUsers, capabilityByUser],
  )

  const handleConfirm = async (): Promise<void> => {
    const incompleteExclusionRow = exclusionRows.some((row) => {
      const hasDate = row.date !== undefined
      const hasUser = row.userId !== AUTO_VALUE
      return hasDate !== hasUser
    })
    if (incompleteExclusionRow) {
      toast({
        variant: 'destructive',
        title: 'Exclusão de geração automática incompleta',
        description:
          'Escolha a data e a pessoa de cada exclusão adicionada, ou remova a linha.',
      })
      return
    }

    const capabilities: LouvorPersonCapabilityAssignment[] = eligibleUsers.map(
      (user) => {
        const edit = capabilityByUser[user.id] ?? toCapabilityEdit(user)
        return {
          userId: user.id,
          functions: edit.functions,
          instruments: edit.instruments,
          isMinistrante: edit.isMinistrante,
          ministranteFirstSundayOfMonth: edit.ministranteFirstSundayOfMonth,
        }
      },
    )

    const dateExclusions: LouvorDateExclusionDto[] = exclusionRows
      .filter((row) => row.date !== undefined && row.userId !== AUTO_VALUE)
      .map((row) => ({ userId: row.userId, date: row.date as Date }))

    setIsSubmitting(true)
    try {
      await onConfirm(
        capabilities,
        saturdayDates.filter((date): date is Date => date !== undefined),
        overwrite,
        dateExclusions,
        ministrantePin === AUTO_VALUE ? undefined : ministrantePin,
      )
      onOpenChange(false)
    } catch {
      // Erro já notificado via toast dentro do hook de mutação — mantém o Sheet aberto.
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>
            Gerar escala de Louvor de {MONTHS[month - 1]}/{year}
          </SheetTitle>
          <SheetDescription>
            Confirme a capacidade de cada pessoa antes de rodar o rodízio. Sexta
            e domingo da mesma semana podem ter pessoas diferentes por posição —
            cada data de culto é escalada independentemente.
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-1 flex-col gap-5 overflow-y-auto pr-1">
          <SheetSection>
            <SheetSectionHeader icon={Users} title="Capacidade por pessoa" />
            {eligibleUsers.length === 0 ? (
              <p className="text-sm text-muted">
                Nenhuma pessoa de Louvor ativa cadastrada ainda.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {eligibleUsers.map((user) => {
                  const edit =
                    capabilityByUser[user.id] ?? toCapabilityEdit(user)
                  return (
                    <div
                      key={user.id}
                      className="flex flex-col gap-3 rounded-md border border-border bg-surface p-3"
                    >
                      <span className="text-sm font-medium text-ink">
                        {user.name}
                      </span>
                      <div className="flex flex-wrap gap-3">
                        {FUNCTION_OPTIONS.map((option) => (
                          <label
                            key={option.value}
                            className="flex items-center gap-1.5 text-sm text-ink"
                          >
                            <Checkbox
                              checked={edit.functions.includes(option.value)}
                              onCheckedChange={() =>
                                toggleFunction(user.id, option.value)
                              }
                              aria-label={`${option.label} -- ${user.name}`}
                            />
                            {option.label}
                          </label>
                        ))}
                      </div>

                      {edit.functions.includes('instrumental') ? (
                        <div className="flex flex-col gap-1.5 rounded-md border border-border bg-subtle p-2.5">
                          <span className="text-xs font-medium text-muted">
                            Instrumentos
                          </span>
                          <div className="flex flex-wrap gap-3">
                            {INSTRUMENT_OPTIONS.map((option) => (
                              <label
                                key={option.value}
                                className="flex items-center gap-1.5 text-sm text-ink"
                              >
                                <Checkbox
                                  checked={edit.instruments.includes(
                                    option.value,
                                  )}
                                  onCheckedChange={() =>
                                    toggleInstrument(user.id, option.value)
                                  }
                                  aria-label={`${option.label} -- ${user.name}`}
                                />
                                {option.label}
                              </label>
                            ))}
                          </div>
                        </div>
                      ) : null}

                      <label className="flex items-center gap-1.5 text-sm text-ink">
                        <Checkbox
                          checked={edit.isMinistrante}
                          onCheckedChange={() => toggleIsMinistrante(user.id)}
                          aria-label={`Ministrante -- ${user.name}`}
                        />
                        Ministrante
                      </label>

                      {edit.isMinistrante ? (
                        <label className="ml-6 flex items-center gap-1.5 text-sm text-muted">
                          <Checkbox
                            checked={edit.ministranteFirstSundayOfMonth}
                            onCheckedChange={() =>
                              toggleMinistranteFirstSunday(user.id)
                            }
                            aria-label={`Ministrante do 1º domingo do mês (preferência) -- ${user.name}`}
                          />
                          Ministrante do 1º domingo do mês (preferência)
                        </label>
                      ) : null}
                    </div>
                  )
                })}
              </div>
            )}
          </SheetSection>

          <SheetSection>
            <SheetSectionHeader
              icon={Ban}
              title="Exclusão de Geração Automática — Culto do Mês"
            />
            <p className="text-sm text-muted">
              Impede que uma pessoa específica seja escalada em QUALQUER posição
              numa data exata de culto — não afeta as demais datas do mês.
            </p>

            {exclusionRows.map((row, index) => (
              <div
                key={row.key}
                className="flex flex-col gap-2 rounded-md border border-border bg-surface p-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted">
                    Exclusão {index + 1}
                  </span>
                  <Button
                    type="button"
                    variant="destructive"
                    size="icon"
                    onClick={() =>
                      setExclusionRows((prev) =>
                        prev.filter((r) => r.key !== row.key),
                      )
                    }
                    aria-label={`Remover exclusão ${index + 1}`}
                    className="h-8 w-8 rounded-md shadow-sm transition-all hover:shadow-md"
                  >
                    <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
                  </Button>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs text-muted">Culto Data</Label>
                    <DatePicker
                      value={row.date}
                      onChange={(next) =>
                        updateExclusionRow(row.key, { date: next })
                      }
                      placeholder="Selecionar data"
                    />
                    {row.date ? (
                      <p className="text-xs text-muted">
                        {formatServiceDateWithWeekday(row.date.toISOString())}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs text-muted">Pessoa</Label>
                    <Select
                      value={row.userId}
                      onValueChange={(value) =>
                        updateExclusionRow(row.key, { userId: value })
                      }
                    >
                      <SelectTrigger
                        aria-label={`Pessoa da exclusão ${index + 1}`}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={AUTO_VALUE}>Selecione</SelectItem>
                        {eligibleUsers.map((user) => (
                          <SelectItem key={user.id} value={user.id}>
                            {user.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            ))}

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setExclusionRows((prev) => [
                  ...prev,
                  createEmptyDateExclusionRow(),
                ])
              }
              className="w-fit gap-1.5 rounded-md shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0"
            >
              <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
              Adicionar exclusão
            </Button>
          </SheetSection>

          <SheetSection>
            <SheetSectionHeader
              icon={Mic2}
              title="Ministrante do 1º domingo do mês (opcional)"
            />
            <p className="text-sm text-muted">
              Sem pin, o rodízio decide sozinho entre quem está marcado como
              ministrante. No máximo uma pessoa pode ser pinada por geração.
            </p>
            {ministranteCandidates.length === 0 ? (
              <p className="text-sm text-muted">
                Nenhuma pessoa marcada como ministrante acima ainda.
              </p>
            ) : (
              <Select value={ministrantePin} onValueChange={setMinistrantePin}>
                <SelectTrigger aria-label="Ministrante do 1º domingo do mês">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={AUTO_VALUE}>
                    Automático (rodízio decide)
                  </SelectItem>
                  {ministranteCandidates.map((user) => (
                    <SelectItem key={user.id} value={user.id}>
                      {user.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </SheetSection>

          <SheetSection>
            <SheetSectionHeader
              icon={CalendarOff}
              title="Sábados excepcionais (opcional)"
            />
            <p className="text-sm text-muted">
              Datas de sábado com culto extra — escalada de forma independente,
              como qualquer outra data do mês.
            </p>
            {saturdayDates.map((date, index) => (
              // eslint-disable-next-line react/no-array-index-key -- lista de inputs sem identidade própria além da posição
              <div key={index} className="flex items-center gap-2">
                <DatePicker
                  value={date}
                  onChange={(next) =>
                    setSaturdayDates((prev) =>
                      prev.map((d, i) => (i === index ? next : d)),
                    )
                  }
                  placeholder="Selecionar data"
                />
                <Button
                  type="button"
                  variant="destructive"
                  size="icon"
                  onClick={() =>
                    setSaturdayDates((prev) =>
                      prev.filter((_, i) => i !== index),
                    )
                  }
                  aria-label="Remover data"
                  className="rounded-md shadow-sm transition-all hover:shadow-md"
                >
                  <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSaturdayDates((prev) => [...prev, undefined])}
              className="w-fit gap-1.5 rounded-md shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0"
            >
              <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
              Adicionar sábado
            </Button>
          </SheetSection>

          <SheetSection>
            <SheetSectionHeader icon={Settings2} title="Opções finais" />

            <label
              className={
                'flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-sm shadow-sm transition-all' +
                (overwrite
                  ? ' border-danger/40 bg-danger/10'
                  : ' border-border bg-surface hover:bg-subtle hover:shadow-md')
              }
            >
              <input
                type="checkbox"
                checked={overwrite}
                onChange={(event) => setOverwrite(event.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-danger"
              />
              <span>
                <span className="block font-medium text-ink">
                  Sobrescrever escala já gerada deste mês, se houver
                </span>
                <span className="block text-muted">
                  Exclui todas as linhas existentes de {MONTHS[month - 1]}/
                  {year} (geradas, manuais ou importadas) antes de gerar de
                  novo. Não afeta outros meses.
                </span>
              </span>
            </label>
          </SheetSection>
        </div>

        <SheetFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="flex-1 rounded-lg shadow-sm transition-all hover:shadow-md"
          >
            Cancelar
          </Button>
          <Button
            type="button"
            variant="dark"
            className="flex-1 shadow-sm"
            disabled={isSubmitting || eligibleUsers.length === 0}
            onClick={() => void handleConfirm()}
          >
            {isSubmitting
              ? 'Gerando…'
              : overwrite
                ? 'Sobrescrever e gerar'
                : 'Confirmar e gerar'}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
