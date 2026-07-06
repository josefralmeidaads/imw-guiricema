import { describe, expect, it } from 'vitest'

import type { CarouselImageDto } from '../types'
import { buildReorderPayload } from './reorder'

/**
 * Ver specs/posts-eventos-crud.md, critério de aceite 3: "Reordenar 5 itens
 * do carousel gera 1 requisição, não 5". `buildReorderPayload` é a função
 * pura chamada por `handleDragEnd` (carousel-section.tsx) — aqui provamos
 * que ela sempre monta 1 único objeto com todos os itens afetados, nunca
 * dispara nada por item (não há fetch/axios aqui, é só a montagem do
 * payload).
 */
function buildItem(overrides: Partial<CarouselImageDto>): CarouselImageDto {
  return {
    id: 'item-1',
    imageUrl: 'https://cdn.example.com/img.jpg',
    caption: null,
    linkedPostId: null,
    order: 0,
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

describe('buildReorderPayload', () => {
  it('monta 1 único objeto { items: [...] } com os 5 itens reordenados, nunca 5 payloads separados', () => {
    const reorderedItems: CarouselImageDto[] = [
      buildItem({ id: 'e', order: 4 }),
      buildItem({ id: 'd', order: 3 }),
      buildItem({ id: 'c', order: 2 }),
      buildItem({ id: 'b', order: 1 }),
      buildItem({ id: 'a', order: 0 }),
    ]

    const payload = buildReorderPayload(reorderedItems)

    // 1 único objeto de payload, com um array de 5 posições (não 5 payloads).
    expect(payload).toEqual({
      items: [
        { id: 'e', order: 0 },
        { id: 'd', order: 1 },
        { id: 'c', order: 2 },
        { id: 'b', order: 3 },
        { id: 'a', order: 4 },
      ],
    })
    expect(Object.keys(payload)).toEqual(['items'])
    expect(payload.items).toHaveLength(5)
  })

  it('recalcula o order de TODOS os itens da lista (0..N-1), mesmo os que não mudaram de posição', () => {
    const items: CarouselImageDto[] = [
      buildItem({ id: 'a', order: 0 }),
      buildItem({ id: 'b', order: 1 }),
    ]

    const payload = buildReorderPayload(items)

    expect(payload.items).toEqual([
      { id: 'a', order: 0 },
      { id: 'b', order: 1 },
    ])
  })

  it('lista vazia gera payload com items: [] (sem lançar erro)', () => {
    expect(buildReorderPayload([])).toEqual({ items: [] })
  })
})
