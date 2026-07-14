import type { PostCommentStatus } from '@imw/shared'
import { toast } from '@imw/ui-kit'
import { useCallback, useEffect, useState } from 'react'

import { fetchAdminComments, moderateCommentRequest } from '../api'
import type { AdminCommentDto } from '../types'

export type FetchStatus = 'loading' | 'success' | 'error'

/**
 * Puro, sem dependência de React — testável isoladamente (ver
 * `use-comment-moderation.spec.ts`, não há `@testing-library/react`
 * configurado neste workspace, mesmo padrão de `dashboard-section.spec.ts`
 * em modules/financeiro). Se o comentário moderado deixou de pertencer ao
 * filtro ativo (o caso comum: aprovar/rejeitar enquanto o filtro é
 * "pending"), ele some da lista local; senão só é atualizado in place.
 */
export function applyModerationUpdate(
  comments: AdminCommentDto[],
  updated: AdminCommentDto,
  statusFilter: PostCommentStatus,
): AdminCommentDto[] {
  if (updated.status !== statusFilter) {
    return comments.filter((comment) => comment.id !== updated.id)
  }
  return comments.map((comment) =>
    comment.id === updated.id ? updated : comment,
  )
}

/** O badge de pendentes só decresce quando um comentário SAI de `pending` — nunca volta a subir (não existe ação que reverta para `pending` nesta tela). */
export function nextPendingCount(
  currentCount: number,
  previousStatus: PostCommentStatus,
  nextStatus: PostCommentStatus,
): number {
  if (previousStatus === 'pending' && nextStatus !== 'pending') {
    return Math.max(0, currentCount - 1)
  }
  return currentCount
}

export interface UseCommentModerationResult {
  comments: AdminCommentDto[]
  status: FetchStatus
  reload: () => void
  /** Contagem de `pending` — visível no badge do cabeçalho mesmo quando o
   * filtro ativo é `approved`/`rejected` (ver specs/comment-moderation-admin.md). */
  pendingCount: number
  moderateComment: (
    comment: AdminCommentDto,
    status: PostCommentStatus,
  ) => Promise<AdminCommentDto>
}

/**
 * `comments` sempre reflete o `GET /admin/comments?status=` do `statusFilter`
 * atual (fila de trabalho, mais antigo primeiro — ordenação já vem do
 * backend). Trocar `statusFilter` refaz a busca (mesmo padrão de
 * `useMonthlyReport(month, year)` em modules/financeiro).
 */
export function useCommentModeration(
  statusFilter: PostCommentStatus,
): UseCommentModerationResult {
  const [comments, setComments] = useState<AdminCommentDto[]>([])
  const [status, setStatus] = useState<FetchStatus>('loading')
  const [pendingCount, setPendingCount] = useState(0)

  const reload = useCallback(() => {
    setStatus('loading')
    fetchAdminComments(statusFilter)
      .then((data) => {
        setComments(data)
        setStatus('success')
        // Evita uma segunda chamada idêntica: quando o filtro ativo já é
        // "pending", o tamanho desta mesma lista É a contagem do badge.
        if (statusFilter === 'pending') setPendingCount(data.length)
      })
      .catch(() => setStatus('error'))
  }, [statusFilter])

  useEffect(() => {
    reload()
  }, [reload])

  // Mantém o badge de pendentes visível mesmo navegando pelas abas
  // approved/rejected — só dispara a call extra quando o filtro ativo não é
  // "pending" (senão seria a mesma requisição do reload acima duplicada).
  useEffect(() => {
    if (statusFilter === 'pending') return
    let cancelled = false
    fetchAdminComments('pending')
      .then((data) => {
        if (!cancelled) setPendingCount(data.length)
      })
      .catch(() => {
        // Falha silenciosa: é só o número do badge, o fallback de erro
        // "de verdade" é o da lista principal (`status === 'error'` acima).
      })
    return () => {
      cancelled = true
    }
  }, [statusFilter])

  const moderateComment = useCallback(
    async (
      comment: AdminCommentDto,
      nextStatus: PostCommentStatus,
    ): Promise<AdminCommentDto> => {
      try {
        const updated = await moderateCommentRequest(comment.id, {
          status: nextStatus,
        })
        setComments((prev) =>
          applyModerationUpdate(prev, updated, statusFilter),
        )
        setPendingCount((prev) =>
          nextPendingCount(prev, comment.status, updated.status),
        )
        toast({
          title:
            nextStatus === 'approved'
              ? 'Comentário aprovado'
              : 'Comentário rejeitado',
          description:
            nextStatus === 'approved'
              ? 'O comentário passou a aparecer no site público.'
              : 'O comentário foi ocultado da visão do visitante.',
        })
        return updated
      } catch {
        toast({
          variant: 'destructive',
          title: 'Erro ao moderar comentário',
          description: 'Não foi possível salvar. Tente novamente.',
        })
        throw new Error('moderate-comment-failed')
      }
    },
    [statusFilter],
  )

  return { comments, status, reload, pendingCount, moderateComment }
}
