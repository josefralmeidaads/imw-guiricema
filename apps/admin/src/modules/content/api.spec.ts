import type { ReorderCarouselDto } from '@imw/shared'
import { describe, expect, it, vi } from 'vitest'

import { reorderCarouselImagesRequest } from './api'

// vi.mock é hoisted para o topo do arquivo — a referência ao mock precisa
// vir de vi.hoisted() para não ser um "Cannot access before initialization".
const { patchMock } = vi.hoisted(() => ({
  patchMock: vi.fn().mockResolvedValue({ data: undefined }),
}))

vi.mock('../../lib/api-client', () => ({
  apiClient: {
    patch: patchMock,
  },
}))

/**
 * Ver specs/posts-eventos-crud.md, critério de aceite 3: "Reordenar 5 itens
 * do carousel gera 1 requisição, não 5". `reorderCarouselImagesRequest` é a
 * única chamada de rede feita pelo handler de drag-and-drop
 * (carousel-section.tsx -> useCarouselImages.reorderCarouselImages) —
 * mocka `apiClient` para provar, na camada de rede, que reordenar N itens
 * dispara exatamente 1 chamada HTTP (nunca N chamadas em loop).
 */
describe('reorderCarouselImagesRequest', () => {
  it('reordenar 5 itens dispara exatamente 1 chamada a apiClient.patch, com todos os itens no mesmo corpo', async () => {
    const payload: ReorderCarouselDto = {
      items: [
        { id: 'a', order: 4 },
        { id: 'b', order: 3 },
        { id: 'c', order: 2 },
        { id: 'd', order: 1 },
        { id: 'e', order: 0 },
      ],
    }

    await reorderCarouselImagesRequest(payload)

    expect(patchMock).toHaveBeenCalledTimes(1)
    expect(patchMock).toHaveBeenCalledWith('/carousel-images/reorder', payload)
    expect(patchMock.mock.calls[0]?.[1]?.items).toHaveLength(5)
  })
})
