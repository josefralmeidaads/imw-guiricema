import type {
  LouvorBaseFunction,
  LouvorInstrument,
  LouvorScheduleAssignmentSource,
  LouvorScheduleFunction,
} from '@imw/shared'

/** Formato de resposta de `GET /escalacoes-louvor/schedule-assignments` --
 *  sibling de ScheduleAssignmentDto (Midia), arquivo NOVO (nunca reaproveita
 *  types.ts de Midia). */
export interface LouvorScheduleAssignmentDto {
  id: string
  serviceDate: string
  function: LouvorScheduleFunction
  userId: string
  userName: string
  source: LouvorScheduleAssignmentSource
  createdById: string
  createdAt: string
  updatedAt: string
  userRemoved: boolean
}

export interface EligibleLouvorUserDto {
  id: string
  name: string
  functions: LouvorBaseFunction[]
  instruments: LouvorInstrument[]
  isMinistrante: boolean
  ministranteFirstSundayOfMonth: boolean
}

export interface ImportLouvorScheduleAssignmentsResultDto {
  created: LouvorScheduleAssignmentDto[]
  errors: { row: number; message: string }[]
}

export interface LouvorGenerationWarningDto {
  date: string
  function: string
  message: string
}

export interface GenerateLouvorScheduleResultDto {
  assignments: LouvorScheduleAssignmentDto[]
  warnings: LouvorGenerationWarningDto[]
}
