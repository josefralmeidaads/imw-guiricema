import { BadRequestError } from '../../../../shared-kernel/errors/domain-errors'
import type { ScheduleFunction } from '../entities/escalacoes.entities'

const FUNCTION_LABELS: Record<ScheduleFunction, string> = {
  media_projection: 'Mídia (Projeção)',
  media_stories: 'Mídia (Stories)',
}

/**
 * Lançado quando o pareamento inicial da 1ª rodada (ver
 * .claude/skills/escala-rodizio-mensal/SKILL.md, "Pareamento inicial") é
 * inválido: pessoa sem capacidade pra função escolhida, ou a mesma pessoa
 * indicada pras duas funções. O schema Zod (`scheduleInitialPairingSchema`)
 * já barra o caso de mesma pessoa antes de chegar aqui — este erro cobre
 * também quem chama `gerarEscalaMensal` direto (testes, outros use cases
 * futuros) sem passar pelo schema.
 */
export class InvalidInitialPairingError extends BadRequestError {
  constructor(
    reason: 'capability' | 'same-person',
    scheduleFunction?: ScheduleFunction,
  ) {
    super(
      reason === 'same-person'
        ? 'Projeção e Stories da 1ª rodada precisam ser pessoas diferentes.'
        : `A pessoa escolhida para ${FUNCTION_LABELS[scheduleFunction!]} na 1ª rodada não tem capacidade para essa função.`,
    )
    this.name = 'InvalidInitialPairingError'
  }
}
