import type { PostComment } from '../../domain/entities/engagement.entities'

/**
 * Nunca expõe `visitorId` na resposta HTTP — nem pra rota pública (dado
 * de outro visitante) nem pra fila de moderação do admin (privacidade do
 * visitante, sem necessidade funcional de expor esse identificador aqui).
 */
export function commentToHttp(comment: PostComment) {
  return {
    id: comment.id,
    postId: comment.postId,
    authorName: comment.authorName,
    content: comment.content,
    status: comment.status,
    createdAt: comment.createdAt.toISOString(),
    moderatedAt: comment.moderatedAt ? comment.moderatedAt.toISOString() : null,
    moderatedBy: comment.moderatedBy,
  }
}
