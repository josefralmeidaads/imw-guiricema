import type {
  ScheduleCapabilityAssignment,
  ScheduleFixedPairing,
  ScheduleFunctionCapability,
  SchedulePairingExclusion,
} from '@imw/shared'
import {
  Button,
  Input,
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
  Plus,
  Settings2,
  Shuffle,
  Trash2,
  Users,
} from 'lucide-react'
import { type ReactNode, useEffect, useMemo, useState } from 'react'

import { DatePicker } from '../../../components/date-picker'
import { MODULE_ACCENT_COLOR } from '../lib/colors'
import { MONTHS } from '../lib/months'
import { countPossiblePairings } from '../lib/pairing-count'
import type { EligibleUserDto } from '../types'

/** Header compacto de seção pra dentro dos Sheets (mais leve que o
 *  `SectionCardHeader` completo, pensado pra `Card` de página) — mesmo
 *  padrão visual (ícone em caixa de acento `rounded-lg` + `shadow-sm`),
 *  privado deste arquivo. Ver specs/escalacoes-sheets-visual-redesign.md. */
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
          backgroundColor: `${MODULE_ACCENT_COLOR}1F`,
          color: MODULE_ACCENT_COLOR,
        }}
        aria-hidden="true"
      >
        <Icon size={16} strokeWidth={1.75} />
      </span>
      <h3 className="text-sm font-medium text-ink">{title}</h3>
    </div>
  )
}

/** Wrapper visual de cada seção do Sheet — borda + fundo + raio grande +
 *  sombra sutil (mesmo padrão de card do módulo, ver `index.css`, "Fase 2 do
 *  redesign shadcn.io"). Privado deste arquivo. */
function SheetSection({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-subtle p-4 shadow-sm transition-shadow hover:shadow-md motion-reduce:transition-none">
      {children}
    </div>
  )
}

const CAPABILITY_OPTIONS: {
  value: ScheduleFunctionCapability
  label: string
}[] = [
  { value: 'both', label: 'Ambos (Projeção e Stories)' },
  { value: 'projection_only', label: 'Só Projeção' },
  { value: 'stories_only', label: 'Só Stories' },
]

/** Sentinela pro Select — Radix não aceita `value=""` num SelectItem. */
const AUTO_PAIRING_VALUE = '__auto__'

/** Uma linha da lista de duplas fixas no Sheet — estado local do form, com
 *  `key` estável pra `React.key` e sentinelas `AUTO_PAIRING_VALUE` até a
 *  dupla ser completada (ver "Pareamento inicial — múltiplas duplas"). */
interface PairingRow {
  key: string
  projectionUserId: string
  storiesUserId: string
  roundCount: number
}

function createEmptyPairingRow(): PairingRow {
  return {
    key: crypto.randomUUID(),
    projectionUserId: AUTO_PAIRING_VALUE,
    storiesUserId: AUTO_PAIRING_VALUE,
    roundCount: 1,
  }
}

/** Uma linha da lista de exclusões de pareamento — o OPOSTO semântico de
 *  `PairingRow`: em vez de fixar quem faz cada função, só marca duas
 *  pessoas que nunca podem aparecer juntas na mesma rodada pelo rodízio
 *  livre (ver "Exclusões de pareamento" abaixo). Sem função associada —
 *  exclusão é sobre a PESSOA, não sobre Projeção/Stories. */
interface ExclusionRow {
  key: string
  userIdA: string
  userIdB: string
}

function createEmptyExclusionRow(): ExclusionRow {
  return {
    key: crypto.randomUUID(),
    userIdA: AUTO_PAIRING_VALUE,
    userIdB: AUTO_PAIRING_VALUE,
  }
}

interface GenerateScheduleSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  eligibleUsers: EligibleUserDto[]
  month: number
  year: number
  onConfirm: (
    capabilities: ScheduleCapabilityAssignment[],
    extraSaturdayDates: Date[],
    overwrite: boolean,
    pairings: ScheduleFixedPairing[],
    pairingExclusions: SchedulePairingExclusion[],
    fromToday: boolean,
  ) => Promise<void>
}

/**
 * Passo de confirmação exigido antes de toda geração automática (ver
 * specs/escalacoes-midia-rodizio.md, "Capacidade por pessoa"): o editor
 * revisa/ajusta a capacidade de cada `user_music` ativo e pode informar
 * sábados excepcionais antes de confirmar. Pré-preenchido com a capacidade
 * salva da última vez (default `both`).
 */
export function GenerateScheduleSheet({
  open,
  onOpenChange,
  eligibleUsers,
  month,
  year,
  onConfirm,
}: GenerateScheduleSheetProps) {
  const [capabilityByUser, setCapabilityByUser] = useState<
    Record<string, ScheduleFunctionCapability>
  >({})
  const [saturdayDates, setSaturdayDates] = useState<(Date | undefined)[]>([])
  const [overwrite, setOverwrite] = useState(false)
  const [pairingRows, setPairingRows] = useState<PairingRow[]>([])
  const [exclusionRows, setExclusionRows] = useState<ExclusionRow[]>([])
  const [fromToday, setFromToday] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const isCurrentMonth = useMemo(() => {
    const now = new Date()
    return month === now.getMonth() + 1 && year === now.getFullYear()
  }, [month, year])

  useEffect(() => {
    if (!open) return
    setCapabilityByUser(
      Object.fromEntries(
        eligibleUsers.map((user) => [user.id, user.capability]),
      ),
    )
    setSaturdayDates([])
    setOverwrite(false)
    setPairingRows([])
    setExclusionRows([])
    setFromToday(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só precisa re-sincronizar quando o Sheet abre
  }, [open])

  // Todo mundo já escolhido (Projeção ou Stories) em QUALQUER outra linha da
  // lista — cada Select de uma linha exclui essas pessoas, generalizando a
  // antiga exclusão "só da outra metade da mesma dupla" (ver spec,
  // "Pareamento inicial — múltiplas duplas").
  function usedElsewhere(rowKey: string): Set<string> {
    const used = new Set<string>()
    for (const row of pairingRows) {
      if (row.key === rowKey) continue
      if (row.projectionUserId !== AUTO_PAIRING_VALUE)
        used.add(row.projectionUserId)
      if (row.storiesUserId !== AUTO_PAIRING_VALUE) used.add(row.storiesUserId)
    }
    return used
  }

  function updatePairingRow(rowKey: string, patch: Partial<PairingRow>): void {
    setPairingRows((prev) =>
      prev.map((row) => (row.key === rowKey ? { ...row, ...patch } : row)),
    )
  }

  function updateExclusionRow(
    rowKey: string,
    patch: Partial<ExclusionRow>,
  ): void {
    setExclusionRows((prev) =>
      prev.map((row) => (row.key === rowKey ? { ...row, ...patch } : row)),
    )
  }

  // Contador global de quantas duplas AINDA são possíveis, descontando quem
  // já foi usado em qualquer linha já adicionada (ver lib/pairing-count.ts).
  const allUsedIds = useMemo(
    () =>
      pairingRows.flatMap((row) =>
        [row.projectionUserId, row.storiesUserId].filter(
          (id) => id !== AUTO_PAIRING_VALUE,
        ),
      ),
    [pairingRows],
  )
  const possiblePairingsCount = useMemo(
    () =>
      countPossiblePairings(
        eligibleUsers.map((user) => ({
          id: user.id,
          capability: capabilityByUser[user.id] ?? user.capability,
        })),
        allUsedIds,
      ),
    [eligibleUsers, capabilityByUser, allUsedIds],
  )

  const handleConfirm = async (): Promise<void> => {
    const incompleteRow = pairingRows.some((row) => {
      const hasProjection = row.projectionUserId !== AUTO_PAIRING_VALUE
      const hasStories = row.storiesUserId !== AUTO_PAIRING_VALUE
      return hasProjection !== hasStories
    })
    if (incompleteRow) {
      toast({
        variant: 'destructive',
        title: 'Pareamento inicial incompleto',
        description:
          'Escolha as duas pessoas (Projeção e Stories) de cada dupla adicionada, ou remova a linha.',
      })
      return
    }

    const incompleteExclusionRow = exclusionRows.some((row) => {
      const hasA = row.userIdA !== AUTO_PAIRING_VALUE
      const hasB = row.userIdB !== AUTO_PAIRING_VALUE
      return hasA !== hasB
    })
    if (incompleteExclusionRow) {
      toast({
        variant: 'destructive',
        title: 'Exclusão de pareamento incompleta',
        description:
          'Escolha as duas pessoas de cada exclusão adicionada, ou remova a linha.',
      })
      return
    }

    const pairings: ScheduleFixedPairing[] = pairingRows
      .filter(
        (row) =>
          row.projectionUserId !== AUTO_PAIRING_VALUE &&
          row.storiesUserId !== AUTO_PAIRING_VALUE,
      )
      .map((row) => ({
        projectionUserId: row.projectionUserId,
        storiesUserId: row.storiesUserId,
        roundCount: row.roundCount,
      }))

    const pairingExclusions: SchedulePairingExclusion[] = exclusionRows
      .filter(
        (row) =>
          row.userIdA !== AUTO_PAIRING_VALUE &&
          row.userIdB !== AUTO_PAIRING_VALUE,
      )
      .map((row) => ({ userIdA: row.userIdA, userIdB: row.userIdB }))

    setIsSubmitting(true)
    try {
      await onConfirm(
        eligibleUsers.map((user) => ({
          userId: user.id,
          capability: capabilityByUser[user.id] ?? 'both',
        })),
        saturdayDates.filter((date): date is Date => date !== undefined),
        overwrite,
        pairings,
        pairingExclusions,
        isCurrentMonth && fromToday,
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
            Gerar escala de {MONTHS[month - 1]}/{year}
          </SheetTitle>
          <SheetDescription>
            Confirme a capacidade de cada pessoa antes de rodar o rodízio.
            Projeção e Stories nunca são a mesma pessoa na mesma rodada, e
            ninguém repete duas rodadas seguidas quando há alternativa.
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-1 flex-col gap-5 overflow-y-auto pr-1">
          <SheetSection>
            <SheetSectionHeader icon={Users} title="Capacidade por pessoa" />
            {eligibleUsers.length === 0 ? (
              <p className="text-sm text-muted">
                Nenhum usuário de Mídia ativo cadastrado ainda.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {eligibleUsers.map((user) => (
                  <div
                    key={user.id}
                    className="flex items-center justify-between gap-3 rounded-md border border-border bg-surface p-3"
                  >
                    <span className="text-sm font-medium text-ink">
                      {user.name}
                    </span>
                    <Select
                      value={capabilityByUser[user.id] ?? 'both'}
                      onValueChange={(value) =>
                        setCapabilityByUser((prev) => ({
                          ...prev,
                          [user.id]: value as ScheduleFunctionCapability,
                        }))
                      }
                    >
                      <SelectTrigger
                        className="w-56"
                        aria-label={`Capacidade de ${user.name}`}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CAPABILITY_OPTIONS.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ))}
              </div>
            )}
          </SheetSection>

          {eligibleUsers.length >= 2 ? (
            <SheetSection>
              <SheetSectionHeader
                icon={Shuffle}
                title="Pareamento inicial (opcional)"
              />
              <p className="text-sm text-muted">
                Fixe uma ou mais duplas (quem faz Projeção e quem faz Stories)
                em N rodadas do mês, espalhadas ao longo dele (não em sequência)
                — nas rodadas entre uma aparição e outra da mesma dupla, o
                rodízio automático escala as demais pessoas do pool normalmente.
                A mesma dupla nunca aparece em duas rodadas seguidas.
              </p>
              <p className="text-xs font-medium text-ink">
                {possiblePairingsCount} pareamento(s) ainda possíve(is) com a
                capacidade atual e as duplas já adicionadas.
              </p>

              {pairingRows.map((row, index) => {
                const used = usedElsewhere(row.key)
                const projectionCandidates = eligibleUsers.filter(
                  (user) =>
                    (capabilityByUser[user.id] ?? user.capability) !==
                      'stories_only' &&
                    user.id !== row.storiesUserId &&
                    !used.has(user.id),
                )
                const storiesCandidates = eligibleUsers.filter(
                  (user) =>
                    (capabilityByUser[user.id] ?? user.capability) !==
                      'projection_only' &&
                    user.id !== row.projectionUserId &&
                    !used.has(user.id),
                )
                const hasBothPicked =
                  row.projectionUserId !== AUTO_PAIRING_VALUE &&
                  row.storiesUserId !== AUTO_PAIRING_VALUE

                return (
                  <div
                    key={row.key}
                    className="flex flex-col gap-2 rounded-md border border-border bg-surface p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-muted">
                        Dupla {index + 1}
                      </span>
                      <Button
                        type="button"
                        variant="destructive"
                        size="icon"
                        onClick={() =>
                          setPairingRows((prev) =>
                            prev.filter((r) => r.key !== row.key),
                          )
                        }
                        aria-label={`Remover dupla ${index + 1}`}
                        className="h-8 w-8 rounded-md shadow-sm transition-all hover:shadow-md"
                      >
                        <Trash2
                          size={15}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </Button>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="flex flex-col gap-1.5">
                        <Label className="text-xs text-muted">Projeção</Label>
                        <Select
                          value={row.projectionUserId}
                          onValueChange={(value) =>
                            updatePairingRow(row.key, {
                              projectionUserId: value,
                            })
                          }
                        >
                          <SelectTrigger
                            aria-label={`Quem faz Projeção na dupla ${index + 1}`}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={AUTO_PAIRING_VALUE}>
                              Automático
                            </SelectItem>
                            {projectionCandidates.map((user) => (
                              <SelectItem key={user.id} value={user.id}>
                                {user.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <Label className="text-xs text-muted">Stories</Label>
                        <Select
                          value={row.storiesUserId}
                          onValueChange={(value) =>
                            updatePairingRow(row.key, {
                              storiesUserId: value,
                            })
                          }
                        >
                          <SelectTrigger
                            aria-label={`Quem faz Stories na dupla ${index + 1}`}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={AUTO_PAIRING_VALUE}>
                              Automático
                            </SelectItem>
                            {storiesCandidates.map((user) => (
                              <SelectItem key={user.id} value={user.id}>
                                {user.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    {hasBothPicked ? (
                      <div className="flex flex-col gap-1.5">
                        <Label className="text-xs text-muted">
                          Em quantas rodadas do mês essa dupla aparece?
                        </Label>
                        <Input
                          type="number"
                          min={1}
                          max={12}
                          className="w-24"
                          value={row.roundCount}
                          onChange={(event) => {
                            const parsed = Number(event.target.value)
                            updatePairingRow(row.key, {
                              roundCount: Number.isFinite(parsed)
                                ? Math.min(12, Math.max(1, Math.trunc(parsed)))
                                : 1,
                            })
                          }}
                        />
                      </div>
                    ) : null}
                  </div>
                )
              })}

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setPairingRows((prev) => [...prev, createEmptyPairingRow()])
                }
                className="w-fit gap-1.5 rounded-md shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
                Adicionar dupla
              </Button>
            </SheetSection>
          ) : null}

          {eligibleUsers.length >= 2 ? (
            <SheetSection>
              <SheetSectionHeader
                icon={Ban}
                title="Exclusões de pareamento (opcional)"
              />
              <p className="text-sm text-muted">
                Impede que duas pessoas específicas apareçam juntas na mesma
                rodada pelo rodízio automático livre — não afeta as duplas fixas
                acima, só as rodadas em que o rodízio decide sozinho.
              </p>

              {exclusionRows.map((row, index) => {
                // Cada Select só exclui quem já foi escolhido no OUTRO
                // Select DA MESMA linha — múltiplas exclusões podem
                // compartilhar pessoas (ex.: José exclui Otávio E Larissa
                // exclui Otávio), então nunca filtra contra outras linhas.
                const candidatesForA = eligibleUsers.filter(
                  (user) => user.id !== row.userIdB,
                )
                const candidatesForB = eligibleUsers.filter(
                  (user) => user.id !== row.userIdA,
                )

                return (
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
                        <Trash2
                          size={15}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </Button>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="flex flex-col gap-1.5">
                        <Label className="text-xs text-muted">Pessoa 1</Label>
                        <Select
                          value={row.userIdA}
                          onValueChange={(value) =>
                            updateExclusionRow(row.key, { userIdA: value })
                          }
                        >
                          <SelectTrigger
                            aria-label={`Pessoa 1 da exclusão ${index + 1}`}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={AUTO_PAIRING_VALUE}>
                              Selecione
                            </SelectItem>
                            {candidatesForA.map((user) => (
                              <SelectItem key={user.id} value={user.id}>
                                {user.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <Label className="text-xs text-muted">Pessoa 2</Label>
                        <Select
                          value={row.userIdB}
                          onValueChange={(value) =>
                            updateExclusionRow(row.key, { userIdB: value })
                          }
                        >
                          <SelectTrigger
                            aria-label={`Pessoa 2 da exclusão ${index + 1}`}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={AUTO_PAIRING_VALUE}>
                              Selecione
                            </SelectItem>
                            {candidatesForB.map((user) => (
                              <SelectItem key={user.id} value={user.id}>
                                {user.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                )
              })}

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setExclusionRows((prev) => [
                    ...prev,
                    createEmptyExclusionRow(),
                  ])
                }
                className="w-fit gap-1.5 rounded-md shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
                Adicionar exclusão
              </Button>
            </SheetSection>
          ) : null}

          <SheetSection>
            <SheetSectionHeader
              icon={CalendarOff}
              title="Sábados excepcionais (opcional)"
            />
            <p className="text-sm text-muted">
              Datas de sábado com culto extra — repete a mesma pessoa da rodada
              da semana correspondente.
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

            {isCurrentMonth ? (
              <label
                className={
                  'flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-sm shadow-sm transition-all' +
                  (fromToday
                    ? ' border-border bg-subtle'
                    : ' border-border bg-surface hover:bg-subtle hover:shadow-md')
                }
              >
                <input
                  type="checkbox"
                  checked={fromToday}
                  onChange={(event) => setFromToday(event.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-ink"
                />
                <span>
                  <span className="block font-medium text-ink">
                    Gerar a partir de hoje
                  </span>
                  <span className="block text-muted">
                    Não cria linhas para dias de {MONTHS[month - 1]}/{year} que
                    já passaram — o rodízio continua calculado com base no mês
                    inteiro, só o que já passou não é salvo.
                  </span>
                </span>
              </label>
            ) : null}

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
            variant="secondary"
            className="flex-1 rounded-lg shadow-sm"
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
