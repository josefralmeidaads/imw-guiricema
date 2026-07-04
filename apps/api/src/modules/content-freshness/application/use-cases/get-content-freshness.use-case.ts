import type { ContentFreshness } from '../../domain/entities/content-freshness.entities'
import type { ContentFreshnessRepository } from '../../domain/repositories/content-freshness.repository'

/**
 * Regra pura de comparação entre as duas fontes de "última atualização de
 * conteúdo público" (post publicado e carousel) — ver
 * specs/site-live-content-notification.md. Deliberadamente feita aqui em JS
 * (não em SQL combinado no repositório) para ser testável sem banco: um só
 * `MAX` combinando as duas tabelas exigiria um JOIN/UNION cujo comportamento
 * em casos-limite (uma das tabelas vazia) é mais fácil de errar e mais difícil
 * de cobrir com teste puro de domínio.
 */
export class GetContentFreshnessUseCase {
  constructor(private readonly repository: ContentFreshnessRepository) {}

  async execute(): Promise<ContentFreshness> {
    const [latestPost, latestCarouselImage] = await Promise.all([
      this.repository.getLatestPublishedPostUpdatedAt(),
      this.repository.getLatestCarouselImageUpdatedAt(),
    ])

    if (!latestPost) return { latestUpdatedAt: latestCarouselImage }
    if (!latestCarouselImage) return { latestUpdatedAt: latestPost }

    return {
      latestUpdatedAt:
        latestPost.getTime() >= latestCarouselImage.getTime()
          ? latestPost
          : latestCarouselImage,
    }
  }
}
