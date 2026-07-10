import { ConflictError } from '../../../../shared-kernel/errors/domain-errors'
import type { ScheduleFunction } from '../entities/escalacoes.entities'

const FUNCTION_LABELS: Record<ScheduleFunction, string> = {
  media_projection: 'Mídia (Projeção)',
  media_stories: 'Mídia (Stories)',
}

/**
 * Lançado quando já existe qualquer linha (gerada ou manual) para a função
 * naquele mês — geração nunca sobrescreve dado existente (ver
 * specs/escalacoes-midia-rodizio.md, regra não-negociável #5). Para
 * regenerar, o editor precisa excluir as linhas existentes primeiro.
 */
export class ScheduleMonthAlreadyGeneratedError extends ConflictError {
  constructor(
    readonly month: number,
    readonly year: number,
    readonly scheduleFunction: ScheduleFunction,
  ) {
    super(
      `Já existe escala de ${FUNCTION_LABELS[scheduleFunction]} para ${month}/${year}. Exclua as linhas existentes antes de gerar novamente.`,
    )
    this.name = 'ScheduleMonthAlreadyGeneratedError'
  }
}
