import { BadRequestError } from '../../../../shared-kernel/errors/domain-errors'
import type { ScheduleFunction } from '../entities/escalacoes.entities'

const FUNCTION_LABELS: Record<ScheduleFunction, string> = {
  media_projection: 'Mídia (Projeção)',
  media_stories: 'Mídia (Stories)',
}

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

/**
 * Lançado quando uma exclusão de pareamento (ver
 * .claude/skills/escala-rodizio-mensal/SKILL.md, "Exclusões de pareamento")
 * torna uma função de uma rodada LIVRE impossível de preencher: depois de
 * eliminar, da lista de candidatos, quem tem exclusão com a pessoa já
 * escalada nesta rodada, não sobra ninguém apto. Diferente das duas regras
 * de anti-repetição (que relaxam em cascata quando o pool aperta), a
 * exclusão de pareamento NUNCA é relaxada — zerar o pool por causa dela é
 * sempre erro de domínio (400), nunca geração silenciosa ignorando a
 * exclusão. Nunca lançado em rodada pareada (dupla fixa) — exclusão só se
 * aplica à seleção livre.
 */
export class UnsatisfiablePairingExclusionError extends BadRequestError {
  constructor(
    scheduleFunction: ScheduleFunction,
    roundFridayDate: Date,
    assignedUserId: string,
    excludedUserId: string,
  ) {
    super(
      `Não é possível escalar ${FUNCTION_LABELS[scheduleFunction]} na rodada de ${isoDate(roundFridayDate)} sem colocar juntas duas pessoas com exclusão de pareamento entre si (${assignedUserId} e ${excludedUserId}) — ajuste as exclusões ou amplie o pool apto a essa função.`,
    )
    this.name = 'UnsatisfiablePairingExclusionError'
  }
}
