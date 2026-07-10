import type { ScheduleFunctionCapability } from '../entities/escalacoes.entities'

export interface ScheduleCapabilityEntry {
  userId: string
  capability: ScheduleFunctionCapability
}

/**
 * Capacidade por pessoa (ver .claude/skills/escala-rodizio-mensal/SKILL.md,
 * "Capacidade por pessoa") — config do módulo Escalações, nunca uma coluna
 * em `user`.
 */
export interface SchedulePersonCapabilityRepository {
  listAll(): Promise<ScheduleCapabilityEntry[]>
  upsertMany(entries: ScheduleCapabilityEntry[]): Promise<void>
}
