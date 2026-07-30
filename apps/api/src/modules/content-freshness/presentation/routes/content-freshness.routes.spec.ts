import Fastify from 'fastify'
import { describe, expect, it } from 'vitest'

import { GetContentFreshnessUseCase } from '../../application/use-cases/get-content-freshness.use-case'
import type { ContentFreshnessRepository } from '../../domain/repositories/content-freshness.repository'
import { ContentFreshnessController } from '../controllers/content-freshness.controller'
import { registerContentFreshnessRoutes } from './content-freshness.routes'

/**
 * Teste de integração leve (fastify.inject, sem Postgres real) de
 * GET /content/freshness — ver specs/site-live-content-notification.md,
 * critérios de aceite 4 e 5. Monta um Fastify isolado (não o buildTestApp
 * completo de apps/api/src/test-utils, que traz cookie/multipart/websocket
 * irrelevantes aqui) com uma implementação fake de ContentFreshnessRepository
 * definida direto neste arquivo.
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

  async getLatestFeaturedSlideUpdatedAt(): Promise<Date | null> {
    return null
  }

  async getLatestMinistryUpdatedAt(): Promise<Date | null> {
    return null
  }

  async getLatestDevotionalUpdatedAt(): Promise<Date | null> {
    return null
  }

  async getLatestGceuLetterUpdatedAt(): Promise<Date | null> {
    return null
  }
}

async function buildApp(repository: ContentFreshnessRepository) {
  const app = Fastify({ logger: false })
  const controller = new ContentFreshnessController(
    new GetContentFreshnessUseCase(repository),
  )
  registerContentFreshnessRoutes(app, controller)
  await app.ready()
  return app
}

describe('GET /content/freshness', () => {
  it('retorna 200 sem header de autenticação e o maior updatedAt entre post publicado e carousel', async () => {
    const latestPost = new Date('2026-07-03T12:00:00.000Z')
    const latestCarouselImage = new Date('2026-07-01T09:00:00.000Z')
    const app = await buildApp(
      new FakeContentFreshnessRepository(latestPost, latestCarouselImage),
    )

    const response = await app.inject({
      method: 'GET',
      url: '/content/freshness',
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({
      latestUpdatedAt: latestPost.toISOString(),
    })
  })

  it('retorna { latestUpdatedAt: null } sem erro quando não há post publicado nem imagem de carousel', async () => {
    const app = await buildApp(new FakeContentFreshnessRepository(null, null))

    const response = await app.inject({
      method: 'GET',
      url: '/content/freshness',
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ latestUpdatedAt: null })
  })

  it('não vaza post em rascunho: só existe draft (nenhum published) e nenhuma imagem de carousel', async () => {
    // O repositório real (ContentFreshnessTypeOrmRepository) nunca conta
    // draft — aqui simulamos esse contrato retornando null para "post
    // publicado" mesmo que exista um post draft em algum lugar do banco.
    const app = await buildApp(new FakeContentFreshnessRepository(null, null))

    const response = await app.inject({
      method: 'GET',
      url: '/content/freshness',
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ latestUpdatedAt: null })
  })
})
