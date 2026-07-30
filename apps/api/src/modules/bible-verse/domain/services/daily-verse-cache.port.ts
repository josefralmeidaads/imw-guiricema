import type { DailyVerse } from '../entities/bible-verse.entities'

/**
 * Cache do versículo do dia por versão (TTL 24h) — evita bater na API
 * externa a cada visitante do site (o tier gratuito de A Bíblia Digital sem
 * token é 20 requisições/hora). Ver GetDailyVerseUseCase.
 */
export interface DailyVerseCachePort {
  get(version: string): Promise<DailyVerse | null>
  set(version: string, verse: DailyVerse): Promise<void>
}
