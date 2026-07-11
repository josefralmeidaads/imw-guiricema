import type {
  ScheduleCapabilityAssignment,
  ScheduleFunctionCapability,
  ScheduleInitialPairing,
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
import { Plus, Shuffle, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { MONTHS } from '../lib/months'
import { countPossiblePairings } from '../lib/pairing-count'
import type { EligibleUserDto } from '../types'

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
    initialPairing: ScheduleInitialPairing | undefined,
    initialPairingRoundCount: number,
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
  const [saturdayDates, setSaturdayDates] = useState<string[]>([])
  const [overwrite, setOverwrite] = useState(false)
  const [pairingProjectionUserId, setPairingProjectionUserId] =
    useState(AUTO_PAIRING_VALUE)
  const [pairingStoriesUserId, setPairingStoriesUserId] =
    useState(AUTO_PAIRING_VALUE)
  const [pairingRoundCount, setPairingRoundCount] = useState(1)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    setCapabilityByUser(
      Object.fromEntries(
        eligibleUsers.map((user) => [user.id, user.capability]),
      ),
    )
    setSaturdayDates([])
    setOverwrite(false)
    setPairingProjectionUserId(AUTO_PAIRING_VALUE)
    setPairingStoriesUserId(AUTO_PAIRING_VALUE)
    setPairingRoundCount(1)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só precisa re-sincronizar quando o Sheet abre
  }, [open])

  const hasProjectionPick = pairingProjectionUserId !== AUTO_PAIRING_VALUE
  const hasStoriesPick = pairingStoriesUserId !== AUTO_PAIRING_VALUE
  const hasPairingSelected = hasProjectionPick && hasStoriesPick

  // Cada Select só oferece quem tem capacidade pra aquela função e ainda não
  // foi escolhido no outro Select — evita a mesma pessoa nas duas funções
  // sem precisar validar isso depois (ver spec, "Pareamento inicial").
  const projectionCandidates = eligibleUsers.filter(
    (user) =>
      (capabilityByUser[user.id] ?? user.capability) !== 'stories_only' &&
      user.id !== pairingStoriesUserId,
  )
  const storiesCandidates = eligibleUsers.filter(
    (user) =>
      (capabilityByUser[user.id] ?? user.capability) !== 'projection_only' &&
      user.id !== pairingProjectionUserId,
  )

  // Quantas combinações (Projeção, Stories) são possíveis com a capacidade
  // atual — independe de qual já foi escolhida em cada Select (ver
  // lib/pairing-count.ts).
  const possiblePairingsCount = useMemo(
    () =>
      countPossiblePairings(
        eligibleUsers.map((user) => ({
          id: user.id,
          capability: capabilityByUser[user.id] ?? user.capability,
        })),
      ),
    [eligibleUsers, capabilityByUser],
  )

  const handleConfirm = async (): Promise<void> => {
    if (hasProjectionPick !== hasStoriesPick) {
      toast({
        variant: 'destructive',
        title: 'Pareamento inicial incompleto',
        description:
          'Escolha as duas pessoas (Projeção e Stories), ou deixe as duas em "Automático".',
      })
      return
    }

    setIsSubmitting(true)
    try {
      await onConfirm(
        eligibleUsers.map((user) => ({
          userId: user.id,
          capability: capabilityByUser[user.id] ?? 'both',
        })),
        saturdayDates.filter(Boolean).map((date) => new Date(date)),
        overwrite,
        hasPairingSelected
          ? {
              media_projection: pairingProjectionUserId,
              media_stories: pairingStoriesUserId,
            }
          : undefined,
        pairingRoundCount,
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
          {eligibleUsers.length === 0 ? (
            <p className="text-sm text-muted">
              Nenhum usuário de Mídia ativo cadastrado ainda.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              <Label>Capacidade por pessoa</Label>
              <div className="flex flex-col gap-2">
                {eligibleUsers.map((user) => (
                  <div
                    key={user.id}
                    className="flex items-center justify-between gap-3 rounded-md border border-border p-3"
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
            </div>
          )}

          {eligibleUsers.length >= 2 ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-1.5">
                <Shuffle
                  size={15}
                  strokeWidth={1.75}
                  className="text-muted"
                  aria-hidden="true"
                />
                <Label>Pareamento inicial (opcional)</Label>
              </div>
              <p className="text-sm text-muted">
                Escolha quem faz Projeção e quem faz Stories nas primeiras
                rodadas do mês — depois disso o rodízio automático decide
                sozinho, alternando normalmente.
              </p>
              <p className="text-xs font-medium text-ink">
                {possiblePairingsCount} pareamento(s) possíve(is) com a
                capacidade atual.
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs text-muted">Projeção</Label>
                  <Select
                    value={pairingProjectionUserId}
                    onValueChange={setPairingProjectionUserId}
                  >
                    <SelectTrigger aria-label="Quem começa na Projeção">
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
                    value={pairingStoriesUserId}
                    onValueChange={setPairingStoriesUserId}
                  >
                    <SelectTrigger aria-label="Quem começa nos Stories">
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
              {hasPairingSelected ? (
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs text-muted">
                    Em quantas rodadas do mês essa dupla aparece?
                  </Label>
                  <Input
                    type="number"
                    min={1}
                    max={12}
                    className="w-24"
                    value={pairingRoundCount}
                    onChange={(event) => {
                      const parsed = Number(event.target.value)
                      setPairingRoundCount(
                        Number.isFinite(parsed)
                          ? Math.min(12, Math.max(1, Math.trunc(parsed)))
                          : 1,
                      )
                    }}
                  />
                  <p className="text-xs text-muted">
                    Essa dupla aparece em {pairingRoundCount} rodada(s),
                    espalhadas ao longo do mês (não em sequência) — nas
                    rodadas entre uma aparição e outra, o rodízio automático
                    escala as demais pessoas do pool normalmente.
                  </p>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="flex flex-col gap-2">
            <Label>Sábados excepcionais (opcional)</Label>
            <p className="text-sm text-muted">
              Datas de sábado com culto extra — repete a mesma pessoa da rodada
              da semana correspondente.
            </p>
            {saturdayDates.map((date, index) => (
              // eslint-disable-next-line react/no-array-index-key -- lista de inputs sem identidade própria além da posição
              <div key={index} className="flex items-center gap-2">
                <Input
                  type="date"
                  value={date}
                  onChange={(event) =>
                    setSaturdayDates((prev) =>
                      prev.map((d, i) =>
                        i === index ? event.target.value : d,
                      ),
                    )
                  }
                />
                <button
                  type="button"
                  onClick={() =>
                    setSaturdayDates((prev) =>
                      prev.filter((_, i) => i !== index),
                    )
                  }
                  aria-label="Remover data"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-ink shadow-sm transition-all hover:border-danger/40 hover:bg-danger/10 hover:text-danger hover:shadow-md"
                >
                  <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setSaturdayDates((prev) => [...prev, ''])}
              className="flex w-fit items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-ink shadow-sm transition-all hover:-translate-y-0.5 hover:bg-subtle hover:shadow-md"
            >
              <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
              Adicionar sábado
            </button>
          </div>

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
                Exclui todas as linhas existentes de {MONTHS[month - 1]}/{year}{' '}
                (geradas, manuais ou importadas) antes de gerar de novo. Não
                afeta outros meses.
              </span>
            </span>
          </label>
        </div>

        <SheetFooter>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="flex-1 rounded-lg border border-border bg-surface px-6 py-3 text-sm font-medium text-ink shadow-sm transition-all hover:bg-subtle hover:shadow-md"
          >
            Cancelar
          </button>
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
