import type {
  ScheduleAssignmentSource,
  ScheduleFunction,
  ScheduleFunctionCapability,
} from '@imw/shared'

/**
 * Formato de resposta de `GET /escalacoes/schedule-assignments` (ver
 * presentation/mappers/to-http.ts no backend) — não duplica schema Zod, é
 * payload de LEITURA (mesma convenção de `AdminUserDto`).
 */
export interface ScheduleAssignmentDto {
  id: string
  serviceDate: string
  roundFridayDate: string
  function: ScheduleFunction
  userId: string
  userName: string
  source: ScheduleAssignmentSource
  createdById: string
  createdAt: string
  updatedAt: string
  /** Ver specs/exclusao-completa-usuario.md — true quando o `userId` desta
   *  linha tem exclusão COMPLETA/irreversível. `userName` continua correto
   *  mesmo assim (snapshot histórico, não depende de join vivo) — este
   *  campo só liga o selo "Usuário removido" na tabela. */
  userRemoved: boolean
}

/** Formato de resposta de `GET /escalacoes/schedule-assignments/eligible-users`. */
export interface EligibleUserDto {
  id: string
  name: string
  capability: ScheduleFunctionCapability
}

/** Formato de resposta de `POST /escalacoes/schedule-assignments/import`. */
export interface ImportScheduleAssignmentsResultDto {
  created: ScheduleAssignmentDto[]
  errors: { row: number; message: string }[]
}
