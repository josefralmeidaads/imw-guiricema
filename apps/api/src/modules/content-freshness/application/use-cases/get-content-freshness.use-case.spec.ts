import { describe, expect, it } from 'vitest'

import type { ContentFreshnessRepository } from '../../domain/repositories/content-freshness.repository'
import { GetContentFreshnessUseCase } from './get-content-freshness.use-case'

/**
 * Teste puro de domínio (sem banco) — cobre a regra de comparação descrita em
 * GetContentFreshnessUseCase (ver specs/site-live-content-notification.md).
 * Fake inline porque o repositório é simples demais para justificar um
 * arquivo em test-utils/fakes (mesma decisão explicada no spec da tarefa).
 */
class FakeContentFreshnessRepository implements ContentFreshnessRepository {
  constructor(
    private readonly latestPost: Date | null,
    private readonly latestCarouselImage: Date | null,
  ) {}

  async getLatestPublishedPostUpdatedAt(): Promise<Date | null> {
    return this.latestPost
  }

  async getLatestCarouselImageUpdatedAt(): Promise<Date | null> {
    return this.latestCarouselImage
  }
}

describe('GetContentFreshnessUseCase', () => {
  it('retorna o updatedAt do post quando ele é mais recente que o do carousel', async () => {
    const latestPost = new Date('2026-07-03T12:00:00.000Z')
    const latestCarouselImage = new Date('2026-07-01T09:00:00.000Z')
    const useCase = new GetContentFreshnessUseCase(
      new FakeContentFreshnessRepository(latestPost, latestCarouselImage),
    )

    const result = await useCase.execute()

    expect(result.latestUpdatedAt).toEqual(latestPost)
  })

  it('retorna o updatedAt do carousel quando ele é mais recente que o do post', async () => {
    const latestPost = new Date('2026-06-01T08:00:00.000Z')
    const latestCarouselImage = new Date('2026-07-03T15:30:00.000Z')
    const useCase = new GetContentFreshnessUseCase(
      new FakeContentFreshnessRepository(latestPost, latestCarouselImage),
    )

    const result = await useCase.execute()

    expect(result.latestUpdatedAt).toEqual(latestCarouselImage)
  })

  it('retorna null quando não há nenhum post publicado nem imagem de carousel', async () => {
    const useCase = new GetContentFreshnessUseCase(
      new FakeContentFreshnessRepository(null, null),
    )

    const result = await useCase.execute()

    expect(result.latestUpdatedAt).toBeNull()
  })
})
