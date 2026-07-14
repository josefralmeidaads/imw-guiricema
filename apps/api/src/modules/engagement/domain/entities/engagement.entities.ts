export type PostCommentStatus = 'pending' | 'approved' | 'rejected'

/**
 * Curtida pública de um Post (ver
 * apps/api/src/modules/posts-events/domain/entities/posts-events.entities.ts)
 * por um visitante anônimo — ver specs/post-engagement.md. Sem regra de
 * cálculo própria (igual Post em posts-events), só o shape de dado; a
 * regra sensível (toggle atômico) vive no repositório, não aqui.
 */
export interface PostLike {
  id: string
  postId: string
  visitorId: string
  createdAt: Date
}

/**
 * Comentário público de um Post — pré-moderação obrigatória (`status`
 * sempre nasce 'pending', ver CreateCommentUseCase). `visitorId` nullable
 * (diferente de PostLike.visitorId): comentar não exige identidade de
 * visitante, só curtir exige (ver ToggleLikeUseCase).
 */
export interface PostComment {
  id: string
  postId: string
  visitorId: string | null
  authorName: string
  content: string
  status: PostCommentStatus
  createdAt: Date
  moderatedAt: Date | null
  moderatedBy: string | null
}
