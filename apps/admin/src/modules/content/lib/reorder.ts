import type { ReorderCarouselDto } from '@imw/shared'

import type { CarouselImageDto } from '../types'

/**
 * Monta o payload de reordenação do carousel a partir da lista já
 * reordenada localmente (resultado do drag-and-drop) — sempre 1 objeto
 * único com a nova posição de todos os itens afetados, nunca N chamadas
 * (ver specs/posts-eventos-crud.md, critério 3, e
 * apps/admin/src/modules/content/CLAUDE.md).
 */
export function buildReorderPayload(
  items: CarouselImageDto[],
): ReorderCarouselDto {
  return { items: items.map((item, index) => ({ id: item.id, order: index })) }
}
