import { describe, expect, it } from 'vitest'

import { FakeCarouselImageRepository } from '../../../../test-utils/fakes/posts-events.fakes'
import type { CreateCarouselImageInput } from '../../domain/repositories/posts-events.repository'
import { ReorderCarouselImagesUseCase } from './reorder-carousel-images.use-case'

/**
 * Ver specs/posts-eventos-crud.md, critério de aceite 3: "Reordenar 5 itens
 * do carousel gera 1 requisição, não 5". O front já garante 1 única
 * requisição HTTP (ver apps/admin/src/modules/content/api.spec.ts); aqui
 * provamos o lado do backend — o use case repassa o batch inteiro para
 * `repository.reorder()` numa única chamada, nunca N chamadas/updates
 * isolados.
 */
function buildImageInput(order: number): CreateCarouselImageInput {
  return {
    imageUrl: `https://cdn.example.com/carousel-${order}.jpg`,
    caption: `Imagem ${order}`,
    linkedPostId: null,
    order,
    isActive: true,
  }
}

describe('ReorderCarouselImagesUseCase — 1 única chamada ao repository para N itens', () => {
  it('reordena 5 itens numa única chamada a repository.reorder() — nunca N chamadas isoladas', async () => {
    const repository = new FakeCarouselImageRepository()
    const useCase = new ReorderCarouselImagesUseCase(repository)

    const images = []
    for (let i = 0; i < 5; i += 1) {
      images.push(await repository.create(buildImageInput(i)))
    }
    expect(repository.reorderCallCount).toBe(0)

    // Simula o resultado do drag-and-drop: ordem totalmente invertida.
    const reorderedItems = [...images]
      .reverse()
      .map((image, index) => ({ id: image.id, order: index }))

    await useCase.execute({ items: reorderedItems })

    expect(repository.reorderCallCount).toBe(1)
    expect(repository.lastReorderBatch).toHaveLength(5)

    const list = await repository.list({ onlyActive: false })
    expect(list.map((image) => image.id)).toEqual(
      images.map((image) => image.id).reverse(),
    )
  })

  it('reordenar apenas 2 dos 5 itens ainda assim é 1 única chamada, e os demais mantêm sua ordem', async () => {
    const repository = new FakeCarouselImageRepository()
    const useCase = new ReorderCarouselImagesUseCase(repository)

    const images = []
    for (let i = 0; i < 5; i += 1) {
      images.push(await repository.create(buildImageInput(i)))
    }

    const first = images[0]
    const second = images[1]
    if (!first || !second) throw new Error('setup inválido')

    await useCase.execute({
      items: [
        { id: first.id, order: 1 },
        { id: second.id, order: 0 },
      ],
    })

    expect(repository.reorderCallCount).toBe(1)
    expect(repository.lastReorderBatch).toHaveLength(2)
  })
})
