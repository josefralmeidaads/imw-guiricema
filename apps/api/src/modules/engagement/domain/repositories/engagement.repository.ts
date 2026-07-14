import type {
  PostComment,
  PostCommentStatus,
} from '../entities/engagement.entities'

export interface ToggleLikeResult {
  /** true = acabou de curtir (linha inserida). false = acabou de descurtir (linha removida). */
  liked: boolean
}

export interface PostLikeRepository {
  /**
   * Atômico: DELETE ... RETURNING id numa única transação; se 0 linhas
   * afetadas, INSERT — nunca "verifica depois insere" em dois passos
   * separados vindos do use case (ver specs/post-engagement.md, "Regra de
   * domínio sensível: toggle de curtida"). Implementação também precisa
   * tratar uma eventual violação da constraint única (post_id, visitor_id)
   * — corrida entre duas transações concorrentes — como "já curtido",
   * nunca deixando o erro de driver vazar como 500.
   */
  toggle(postId: string, visitorId: string): Promise<ToggleLikeResult>
  countByPost(postId: string): Promise<number>
  existsForVisitor(postId: string, visitorId: string): Promise<boolean>
}

export interface CreateCommentInput {
  postId: string
  /** nullable — comentar não exige identidade de visitante (ver PostComment.visitorId). */
  visitorId: string | null
  authorName: string
  content: string
}

export interface PostCommentRepository {
  /** Sempre nasce `status: 'pending'` — nunca aceita status do input (ver CreateCommentUseCase). */
  create(input: CreateCommentInput): Promise<PostComment>
  countApprovedByPost(postId: string): Promise<number>
  /** Só `status: 'approved'`, ordenado createdAt desc (ver specs/post-engagement.md). */
  listApprovedByPost(postId: string): Promise<PostComment[]>
  /** Fila de moderação — ordenado createdAt asc (mais antigo primeiro). */
  listByStatus(status: PostCommentStatus): Promise<PostComment[]>
  findById(id: string): Promise<PostComment | null>
  moderate(
    id: string,
    status: PostCommentStatus,
    moderatedBy: string,
  ): Promise<PostComment>
}
