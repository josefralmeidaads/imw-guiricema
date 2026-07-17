import type {
  LouvorBaseFunction,
  LouvorInstrument,
} from '../entities/louvor.entities'

export interface LouvorCapabilityEntry {
  userId: string
  functions: LouvorBaseFunction[]
  instruments: LouvorInstrument[]
  isMinistrante: boolean
  ministranteFirstSundayOfMonth: boolean
}

/**
 * Capacidade por pessoa de Louvor -- config do módulo Escalações, nunca uma
 * coluna em `user` (mesmo espírito de SchedulePersonCapabilityRepository de
 * Mídia, NÃO reaproveitada -- ver domain/entities/louvor.entities.ts).
 */
export interface LouvorPersonCapabilityRepository {
  listAll(): Promise<LouvorCapabilityEntry[]>
  upsertMany(entries: LouvorCapabilityEntry[]): Promise<void>
}
