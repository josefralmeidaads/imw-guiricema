import { ConflictError } from '../../../../shared-kernel/errors/domain-errors'

/**
 * Lançado quando já existe qualquer linha (gerada, manual ou importada) de
 * Louvor naquele mês — mesmo não-negociável de Mídia (ver
 * ScheduleMonthAlreadyGeneratedError), mas verificado pro CONJUNTO de linhas
 * do mês (não por função — Louvor não tem o loop "uma função de cada vez"
 * de Mídia, ver specs/escalacoes-louvor-rodizio.md).
 */
export class LouvorMonthAlreadyGeneratedError extends ConflictError {
  constructor(
    readonly month: number,
    readonly year: number,
  ) {
    super(
      `Já existe escala de Louvor para ${month}/${year}. Exclua as linhas existentes antes de gerar novamente, ou marque "Sobrescrever".`,
    )
    this.name = 'LouvorMonthAlreadyGeneratedError'
  }
}
