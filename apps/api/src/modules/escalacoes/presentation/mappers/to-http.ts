import type { ScheduleAssignment } from '../../domain/entities/escalacoes.entities'

/** `userRemoved` default `false` — só a listagem (`GET
 *  /escalacoes/schedule-assignments`) checa exclusão completa (ver
 *  `ListScheduleAssignmentsUseCase`); criar/editar/excluir uma linha nunca
 *  precisa disso (o usuário recém-referenciado está, por definição, ativo).
 *  Ver specs/exclusao-completa-usuario.md. */
export function scheduleAssignmentToHttp(
  assignment: ScheduleAssignment,
  userRemoved = false,
) {
  return {
    id: assignment.id,
    serviceDate: assignment.serviceDate,
    roundFridayDate: assignment.roundFridayDate,
    function: assignment.function,
    userId: assignment.userId,
    userName: assignment.userName,
    source: assignment.source,
    createdById: assignment.createdById,
    createdAt: assignment.createdAt,
    updatedAt: assignment.updatedAt,
    userRemoved,
  }
}
