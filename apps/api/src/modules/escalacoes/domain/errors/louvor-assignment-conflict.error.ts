import { ConflictError } from '../../../../shared-kernel/errors/domain-errors'

/**
 * Lançado quando já existe uma linha para a mesma `(service_date, function)`
 * — constraint única `louvor_schedule_assignment_date_function_uq` (ver
 * migration 1700000000026). Como `function` já inclui o instrumento quando
 * aplicável (`instrumental:guitarra`), datas com instrumentos diferentes
 * nunca colidem entre si.
 */
export class LouvorAssignmentConflictError extends ConflictError {
  constructor() {
    super('Já existe uma pessoa escalada para esta data e função/instrumento.')
    this.name = 'LouvorAssignmentConflictError'
  }
}
