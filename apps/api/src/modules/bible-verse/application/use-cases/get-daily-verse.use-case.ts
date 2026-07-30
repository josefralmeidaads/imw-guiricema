import type { DailyVerse } from '../../domain/entities/bible-verse.entities'
import { FALLBACK_VERSE } from '../../domain/entities/bible-verse.entities'
import { BibleVerseUnavailableError } from '../../domain/errors/bible-verse-unavailable.error'
import type { SiteSettingsRepository } from '../../domain/repositories/site-settings.repository'
import type { BibleVerseProviderPort } from '../../domain/services/bible-verse-provider.port'
import type { DailyVerseCachePort } from '../../domain/services/daily-verse-cache.port'

/**
 * GET /bible-verse/daily — versão configurada em SiteSettingsRepository,
 * servida do cache (24h) quando disponível; sem cache, busca na API externa
 * e cacheia o resultado. Falha da API (ou API fora do ar) cai no fallback
 * estático — nunca propaga erro pro visitante do site (ver
 * specs/devocional-versiculo-do-dia.md).
 */
export class GetDailyVerseUseCase {
  constructor(
    private readonly siteSettingsRepository: SiteSettingsRepository,
    private readonly provider: BibleVerseProviderPort,
    private readonly cache: DailyVerseCachePort,
  ) {}

  async execute(): Promise<DailyVerse> {
    const version = await this.siteSettingsRepository.getBibleVersion()

    const cached = await this.cache.get(version)
    if (cached) return cached

    try {
      const { reference, text } = await this.provider.getRandomVerse(version)
      const verse: DailyVerse = { reference, text, version, isFallback: false }
      await this.cache.set(version, verse)
      return verse
    } catch (error) {
      if (!(error instanceof BibleVerseUnavailableError)) throw error
      return FALLBACK_VERSE
    }
  }
}
