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
    private readonly latestFeaturedSlide: Date | null = null,
    private readonly latestMinistry: Date | null = null,
    private readonly latestDevotional: Date | null = null,
    private readonly latestGceuLetter: Date | null = null,
  ) {}

  async getLatestPublishedPostUpdatedAt(): Promise<Date | null> {
    return this.latestPost
  }

  async getLatestCarouselImageUpdatedAt(): Promise<Date | null> {
    return this.latestCarouselImage
  }

  async getLatestFeaturedSlideUpdatedAt(): Promise<Date | null> {
    return this.latestFeaturedSlide
  }

  async getLatestMinistryUpdatedAt(): Promise<Date | null> {
    return this.latestMinistry
  }

  async getLatestDevotionalUpdatedAt(): Promise<Date | null> {
    return this.latestDevotional
  }

  async getLatestGceuLetterUpdatedAt(): Promise<Date | null> {
    return this.latestGceuLetter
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

  it('retorna o updatedAt de um FeaturedSlide quando é mais recente que post/carousel', async () => {
    const latestFeaturedSlide = new Date('2026-07-17T08:19:00.000Z')
    const useCase = new GetContentFreshnessUseCase(
      new FakeContentFreshnessRepository(
        new Date('2026-07-01T00:00:00.000Z'),
        new Date('2026-07-02T00:00:00.000Z'),
        latestFeaturedSlide,
      ),
    )

    const result = await useCase.execute()

    expect(result.latestUpdatedAt).toEqual(latestFeaturedSlide)
  })

  it('considera Ministry, Devotional e GceuLetter na comparação', async () => {
    const latestGceuLetter = new Date('2026-07-17T13:14:03.266Z')
    const useCase = new GetContentFreshnessUseCase(
      new FakeContentFreshnessRepository(
        new Date('2026-07-01T00:00:00.000Z'),
        new Date('2026-07-02T00:00:00.000Z'),
        new Date('2026-07-03T00:00:00.000Z'),
        new Date('2026-07-04T00:00:00.000Z'),
        new Date('2026-07-05T00:00:00.000Z'),
        latestGceuLetter,
      ),
    )

    const result = await useCase.execute()

    expect(result.latestUpdatedAt).toEqual(latestGceuLetter)
  })

  it('retorna null quando todas as 6 fontes estão vazias', async () => {
    const useCase = new GetContentFreshnessUseCase(
      new FakeContentFreshnessRepository(null, null, null, null, null, null),
    )

    const result = await useCase.execute()

    expect(result.latestUpdatedAt).toBeNull()
  })
})
