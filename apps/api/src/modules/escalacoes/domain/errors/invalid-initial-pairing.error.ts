import { BadRequestError } from '../../../../shared-kernel/errors/domain-errors'
import type { ScheduleFunction } from '../entities/escalacoes.entities'

const FUNCTION_LABELS: Record<ScheduleFunction, string> = {
  media_projection: 'Mídia (Projeção)',
  media_stories: 'Mídia (Stories)',
}

/**
 * Lançado quando o pareamento inicial (ver
 * .claude/skills/escala-rodizio-mensal/SKILL.md, "Pareamento inicial") é
 * inválido em qualquer uma das rodadas pareadas (espalhadas pelo mês, não
 * só a 1ª): pessoa sem capacidade pra função escolhida, ou a mesma pessoa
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
        ? 'Projeção e Stories precisam ser pessoas diferentes em toda rodada pareada.'
        : `A pessoa escolhida para ${FUNCTION_LABELS[scheduleFunction!]} não tem capacidade para essa função em uma das rodadas pareadas.`,
    )
    this.name = 'InvalidInitialPairingError'
  }
}
