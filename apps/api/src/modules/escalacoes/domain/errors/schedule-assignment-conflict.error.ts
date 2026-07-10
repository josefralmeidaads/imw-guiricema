import { ConflictError } from '../../../../shared-kernel/errors/domain-errors'

/**
 * Lançado quando já existe uma linha para a mesma `(service_date, function)`
 * — constraint única `schedule_assignment_date_function_uq` (ver
 * database/migrations/1700000000007-CreateScheduleAssignmentTable.ts). Cobre
 * tanto a corrida entre duas gerações concorrentes quanto um lançamento
 * manual tentando duplicar uma data/função já escalada.
 */
export class ScheduleAssignmentConflictError extends ConflictError {
  constructor() {
    super('Já existe uma pessoa escalada para esta data e função.')
    this.name = 'ScheduleAssignmentConflictError'
  }
}
