import { describe, expect, it } from 'vitest'

import { FakePostRepository } from '../../../../test-utils/fakes/posts-events.fakes'
import type { CreatePostInput } from '../../domain/repositories/posts-events.repository'
import { UpdatePostUseCase } from './update-post.use-case'

/**
 * Ver specs/site-v2-content-expansion.md, Fase 1: no máximo um post com
 * `featured: true` por vez. A regra vive no use case (clearFeatured antes de
 * marcar um novo destaque), não em constraint de banco nem no schema Zod.
 */
const newsInput: CreatePostInput = {
  type: 'news',
  title: 'Reforma do telhado é concluída',
  subtitle: null,
  description: 'Obra realizada com apoio da comunidade foi finalizada.',
  coverImageUrl: null,
  eventDate: null,
  eventLocation: null,
  eventCategory: null,
  authorId: 'user-content-admin',
}

describe('UpdatePostUseCase — destaque editorial (featured)', () => {
  it('marcar um post como featured desmarca qualquer outro que já estivesse destacado', async () => {
    const repository = new FakePostRepository()
    const updatePost = new UpdatePostUseCase(repository)

    const first = await repository.create(newsInput)
    const second = await repository.create(newsInput)

    await updatePost.execute({ id: first.id, changes: { featured: true } })
    const secondFeatured = await updatePost.execute({
      id: second.id,
      changes: { featured: true },
    })

    const firstAfter = await repository.findById(first.id)
    expect(firstAfter?.featured).toBe(false)
    expect(secondFeatured.featured).toBe(true)
  })

  it('atualizar outros campos sem tocar featured não desliga o destaque existente', async () => {
    const repository = new FakePostRepository()
    const updatePost = new UpdatePostUseCase(repository)

    const post = await repository.create(newsInput)
    await updatePost.execute({ id: post.id, changes: { featured: true } })

    const updated = await updatePost.execute({
      id: post.id,
      changes: { title: 'Título revisado' },
    })

    expect(updated.featured).toBe(true)
    expect(updated.title).toBe('Título revisado')
  })
})
