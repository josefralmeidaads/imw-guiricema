import { describe, expect, it } from 'vitest'

import type { PostDto } from '../types'
import {
  emptyStateCopyForStatus,
  getAvailableModerationActions,
  resolvePostLabel,
  truncateContent,
} from './comment-moderation-section'

/**
 * Não há `@testing-library/react` configurado neste workspace (ver
 * `dashboard-section.spec.ts`/`import-panel.spec.ts` em modules/financeiro,
 * mesmo padrão) — a lógica de apresentação de `CommentModerationSection`
 * (truncamento, resolução do título do post, ações disponíveis por status,
 * cópia do empty state por filtro) é extraída em funções puras e testada
 * isoladamente aqui.
 */

describe('truncateContent', () => {
  it('mantém o texto intacto quando já é curto o suficiente', () => {
    expect(truncateContent('Que bênção!')).toBe('Que bênção!')
  })

  it('trunca em ~80 caracteres e adiciona reticências quando o texto é mais longo', () => {
    const longContent = 'a'.repeat(120)
    const result = truncateContent(longContent)

    expect(result).toHaveLength(81) // 80 chars + "…"
    expect(result.endsWith('…')).toBe(true)
  })

  it('aceita um limite customizado', () => {
    expect(truncateContent('abcdefghij', 5)).toBe('abcde…')
  })
})

describe('resolvePostLabel', () => {
  const posts: PostDto[] = [
    {
      id: 'post-1',
      type: 'news',
      title: 'Culto de Ação de Graças',
      subtitle: null,
      description: '',
      coverImageUrl: null,
      eventDate: null,
      eventLocation: null,
      eventCategory: null,
      status: 'published',
      featured: false,
      publishedAt: '2026-07-01T00:00:00.000Z',
      authorId: 'user-1',
      createdAt: '2026-07-01T00:00:00.000Z',
      updatedAt: '2026-07-01T00:00:00.000Z',
    },
  ]

  it('mostra o título do post quando encontrado na lista já carregada', () => {
    expect(resolvePostLabel(posts, 'post-1')).toBe('Culto de Ação de Graças')
  })

  it('cai para o id truncado quando o post não é encontrado (ex.: excluído depois do comentário)', () => {
    expect(resolvePostLabel(posts, 'post-inexistente-123')).toBe('post-ine…')
  })
})

describe('getAvailableModerationActions', () => {
  it('mostra aprovar e rejeitar para um comentário pendente', () => {
    expect(getAvailableModerationActions('pending')).toEqual([
      'approve',
      'reject',
    ])
  })

  it('só mostra rejeitar para um comentário já aprovado (corrige uma aprovação enganada)', () => {
    expect(getAvailableModerationActions('approved')).toEqual(['reject'])
  })

  it('só mostra aprovar para um comentário já rejeitado (reverte a rejeição)', () => {
    expect(getAvailableModerationActions('rejected')).toEqual(['approve'])
  })
})

describe('emptyStateCopyForStatus', () => {
  it('reforça que a fila está em dia quando o filtro é "pending"', () => {
    expect(emptyStateCopyForStatus('pending').title).toBe(
      'Nenhum comentário pendente',
    )
  })

  it('tem mensagem específica (não genérica) para "approved"', () => {
    const copy = emptyStateCopyForStatus('approved')
    expect(copy.title).toBe('Nenhum comentário aprovado ainda')
    expect(copy.description.length).toBeGreaterThan(0)
  })

  it('tem mensagem específica (não genérica) para "rejected"', () => {
    const copy = emptyStateCopyForStatus('rejected')
    expect(copy.title).toBe('Nenhum comentário rejeitado')
    expect(copy.description.length).toBeGreaterThan(0)
  })
})
