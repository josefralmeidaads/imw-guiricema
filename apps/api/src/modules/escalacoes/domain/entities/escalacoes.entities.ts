export type ScheduleFunction = 'media_projection' | 'media_stories'

export type ScheduleAssignmentSource = 'generated' | 'manual' | 'imported'

/** Ver .claude/skills/escala-rodizio-mensal/SKILL.md, "Capacidade por
 *  pessoa" — restringe o pool de candidatos de cada função no rodízio. */
export type ScheduleFunctionCapability =
  'both' | 'projection_only' | 'stories_only'

export interface ScheduleAssignment {
  id: string
  serviceDate: Date
  // Identifica a rodada (sexta+domingo) — igual a `serviceDate` na própria
  // linha da sexta, e igual à sexta correspondente na linha do domingo. Ver
  // .claude/skills/escala-rodizio-mensal/SKILL.md.
  roundFridayDate: Date
  function: ScheduleFunction
  userId: string
  // Resolvido via join com a tabela `user` na camada de infrastructure —
  // este módulo não duplica cadastro de pessoa, só referencia por id (ver
  // domain/services/user-directory.port.ts).
  userName: string
  source: ScheduleAssignmentSource
  createdById: string
  deletedAt: Date | null
  createdAt: Date
  updatedAt: Date
}
