import type { DailyVerse } from '../../domain/entities/bible-verse.entities'
import { BibleVerseUnavailableError } from '../../domain/errors/bible-verse-unavailable.error'
import type { SiteSettingsRepository } from '../../domain/repositories/site-settings.repository'
import type { BibleVerseProviderPort } from '../../domain/services/bible-verse-provider.port'
import type { DailyVerseCachePort } from '../../domain/services/daily-verse-cache.port'

/**
 * GET /bible-verse/daily — versão configurada em SiteSettingsRepository,
 * servida do cache (24h) quando disponível; sem cache, busca na API externa
 * e cacheia o resultado.
 *
 * Falha da API externa devolve `null` ("indisponível"), NUNCA um versículo
 * estático: o site só exibe conteúdo ao vivo (decisão do usuário em
 * 2026-08-01, substitui o `FALLBACK_VERSE` removido). Quem chama traduz o
 * `null` num 404, e o card do site cai no empty state — o visitante nunca vê
 * um texto fixo que não consegue distinguir de conteúdo real.
 *
 * Só o SUCESSO é cacheado — indisponibilidade nunca entra no Redis, senão um
 * blip da API externa deixaria o card vazio por 24h.
 */
export class GetDailyVerseUseCase {
  constructor(
    private readonly siteSettingsRepository: SiteSettingsRepository,
    private readonly provider: BibleVerseProviderPort,
    private readonly cache: DailyVerseCachePort,
  ) {}

  async execute(): Promise<DailyVerse | null> {
    const version = await this.siteSettingsRepository.getBibleVersion()

    const cached = await this.cache.get(version)
    if (cached) return cached

    try {
      const { reference, text } = await this.provider.getRandomVerse(version)
      const verse: DailyVerse = { reference, text, version }
      await this.cache.set(version, verse)
      return verse
    } catch (error) {
      // Erro inesperado (bug nosso) continua propagando — só a
      // indisponibilidade conhecida da API externa vira "sem versículo".
      if (!(error instanceof BibleVerseUnavailableError)) throw error
      return null
    }
  }
}
