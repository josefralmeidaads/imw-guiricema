import type { ContentFreshness } from '../../domain/entities/content-freshness.entities'
import type { ContentFreshnessRepository } from '../../domain/repositories/content-freshness.repository'

/**
 * Regra pura de comparação entre as fontes de "última atualização de
 * conteúdo público" — ver specs/site-live-content-notification.md (Fase 2:
 * toda entidade nova de conteúdo do site entra aqui no mesmo PR que a
 * introduz). Deliberadamente feita aqui em JS (não em SQL combinado no
 * repositório) para ser testável sem banco: um só `MAX` combinando várias
 * tabelas exigiria um JOIN/UNION cujo comportamento em casos-limite (alguma
 * das tabelas vazia) é mais fácil de errar e mais difícil de cobrir com teste
 * puro de domínio.
 */
export class GetContentFreshnessUseCase {
  constructor(private readonly repository: ContentFreshnessRepository) {}

  async execute(): Promise<ContentFreshness> {
    const dates = await Promise.all([
      this.repository.getLatestPublishedPostUpdatedAt(),
      this.repository.getLatestCarouselImageUpdatedAt(),
      this.repository.getLatestFeaturedSlideUpdatedAt(),
      this.repository.getLatestMinistryUpdatedAt(),
      this.repository.getLatestDevotionalUpdatedAt(),
      this.repository.getLatestGceuLetterUpdatedAt(),
    ])

    const latestUpdatedAt = dates.reduce<Date | null>((latest, current) => {
      if (!current) return latest
      if (!latest) return current
      return current.getTime() > latest.getTime() ? current : latest
    }, null)

    return { latestUpdatedAt }
  }
}
