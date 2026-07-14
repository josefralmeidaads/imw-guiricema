import { describe, expect, it } from 'vitest'

import type { AdminCommentDto } from '../types'
import {
  applyModerationUpdate,
  nextPendingCount,
} from './use-comment-moderation'

/**
 * `useCommentModeration` mistura estado React (`useState`/`useEffect`) com a
 * lógica de "o que muda na lista local depois de um PATCH bem-sucedido" —
 * este workspace não tem `@testing-library/react` configurado (ver
 * `dashboard-section.spec.ts`/`import-panel.spec.ts` em modules/financeiro,
 * mesmo padrão), então a parte testável isoladamente é extraída como função
 * pura e testada aqui, sem precisar renderizar nada.
 */
function buildComment(
  overrides: Partial<AdminCommentDto> = {},
): AdminCommentDto {
  return {
    id: 'comment-1',
    postId: 'post-1',
    authorName: 'Maria',
    content: 'Que bênção!',
    status: 'pending',
    createdAt: '2026-07-01T10:00:00.000Z',
    moderatedAt: null,
    moderatedBy: null,
    ...overrides,
  }
}

describe('applyModerationUpdate', () => {
  it('remove o comentário da lista local quando o novo status deixa de pertencer ao filtro ativo (caso comum: aprovar/rejeitar na aba "pending")', () => {
    const pending = [
      buildComment({ id: 'a' }),
      buildComment({ id: 'b' }),
      buildComment({ id: 'c' }),
    ]
    const updated = buildComment({
      id: 'b',
      status: 'approved',
      moderatedAt: '2026-07-02T10:00:00.000Z',
      moderatedBy: 'user-1',
    })

    const result = applyModerationUpdate(pending, updated, 'pending')

    expect(result.map((comment) => comment.id)).toEqual(['a', 'c'])
  })

  it('atualiza o item in place quando o novo status ainda pertence ao filtro ativo (edge case: reverter um approved já aprovado de volta pra approved)', () => {
    const approved = [
      buildComment({ id: 'a', status: 'approved' }),
      buildComment({ id: 'b', status: 'approved' }),
    ]
    const updated = buildComment({
      id: 'b',
      status: 'approved',
      content: 'conteúdo atualizado',
    })

    const result = applyModerationUpdate(approved, updated, 'approved')

    expect(result).toHaveLength(2)
    expect(result.find((comment) => comment.id === 'b')?.content).toBe(
      'conteúdo atualizado',
    )
  })

  it('não quebra quando o id atualizado não está mais na lista local (edge case defensivo)', () => {
    const rejected = [buildComment({ id: 'a', status: 'rejected' })]
    const updated = buildComment({ id: 'z', status: 'approved' })

    const result = applyModerationUpdate(rejected, updated, 'rejected')

    expect(result).toEqual(rejected)
  })
})

describe('nextPendingCount', () => {
  it('decresce o badge de pendentes quando o comentário sai de "pending"', () => {
    expect(nextPendingCount(5, 'pending', 'approved')).toBe(4)
    expect(nextPendingCount(5, 'pending', 'rejected')).toBe(4)
  })

  it('nunca fica negativo mesmo se o contador local estiver dessincronizado', () => {
    expect(nextPendingCount(0, 'pending', 'approved')).toBe(0)
  })

  it('não altera a contagem quando o comentário já não estava "pending" (aprovar/rejeitar em outra aba)', () => {
    expect(nextPendingCount(3, 'approved', 'rejected')).toBe(3)
    expect(nextPendingCount(3, 'rejected', 'approved')).toBe(3)
  })
})
