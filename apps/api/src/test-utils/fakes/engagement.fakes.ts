import { randomUUID } from 'node:crypto'

import type {
  PostComment,
  PostCommentStatus,
} from '../../modules/engagement/domain/entities/engagement.entities'
import type {
  CreateCommentInput,
  PostCommentRepository,
  PostLikeRepository,
  ToggleLikeResult,
} from '../../modules/engagement/domain/repositories/engagement.repository'
import type { ContentAdminDirectoryPort } from '../../modules/engagement/domain/services/content-admin-directory.port'
import type {
  EmailMessageInput,
  EmailSenderPort,
} from '../../shared-kernel/services/email-sender.port'

/**
 * Implementação em memória de PostLikeRepository — usada só em testes de
 * use case/rota (nunca Postgres/TypeORM real, ver
 * apps/api/src/test-utils/fakes/posts-events.fakes.ts para o mesmo
 * padrão). Reproduz o MESMO contrato atômico do repositório TypeORM real
 * (ver post-like.typeorm-repository.ts): toggle nunca deixa duas linhas
 * pro mesmo (postId, visitorId). O teste de corrida de verdade (contra a
 * violação de constraint única do Postgres) vive em
 * post-like.typeorm-repository.spec.ts, que exercita a implementação
 * real — este fake só precisa ser correto o bastante pros use
 * cases/rotas.
 */
export class FakePostLikeRepository implements PostLikeRepository {
  private readonly rows = new Set<string>()

  private key(postId: string, visitorId: string): string {
    return `${postId}:${visitorId}`
  }

  async toggle(postId: string, visitorId: string): Promise<ToggleLikeResult> {
    const key = this.key(postId, visitorId)
    if (this.rows.has(key)) {
      this.rows.delete(key)
      return { liked: false }
    }
    this.rows.add(key)
    return { liked: true }
  }

  async countByPost(postId: string): Promise<number> {
    return [...this.rows].filter((key) => key.startsWith(`${postId}:`)).length
  }

  async existsForVisitor(postId: string, visitorId: string): Promise<boolean> {
    return this.rows.has(this.key(postId, visitorId))
  }
}

export class FakePostCommentRepository implements PostCommentRepository {
  private readonly comments = new Map<string, PostComment>()

  async create(input: CreateCommentInput): Promise<PostComment> {
    const comment: PostComment = {
      id: randomUUID(),
      postId: input.postId,
      visitorId: input.visitorId,
      authorName: input.authorName,
      content: input.content,
      status: 'pending',
      createdAt: new Date(),
      moderatedAt: null,
      moderatedBy: null,
    }
    this.comments.set(comment.id, comment)
    return comment
  }

  async countApprovedByPost(postId: string): Promise<number> {
    return [...this.comments.values()].filter(
      (comment) => comment.postId === postId && comment.status === 'approved',
    ).length
  }

  async listApprovedByPost(postId: string): Promise<PostComment[]> {
    return [...this.comments.values()]
      .filter(
        (comment) => comment.postId === postId && comment.status === 'approved',
      )
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
  }

  async listByStatus(status: PostCommentStatus): Promise<PostComment[]> {
    return [...this.comments.values()]
      .filter((comment) => comment.status === status)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
  }

  async findById(id: string): Promise<PostComment | null> {
    return this.comments.get(id) ?? null
  }

  async moderate(
    id: string,
    status: PostCommentStatus,
    moderatedBy: string,
  ): Promise<PostComment> {
    const existing = this.comments.get(id)
    if (!existing)
      throw new Error(`PostComment ${id} não encontrado no fake repository`)

    const updated: PostComment = {
      ...existing,
      status,
      moderatedAt: new Date(),
      moderatedBy,
    }
    this.comments.set(id, updated)
    return updated
  }

  seed(comment: PostComment): void {
    this.comments.set(comment.id, comment)
  }
}

/**
 * Fake de ContentAdminDirectoryPort — lista fixa injetada pelo teste (ver
 * apps/api/src/modules/engagement/domain/services/content-admin-directory.port.ts).
 * Default vazio: testes que não se importam com notificação não precisam
 * seedar nada.
 */
export class FakeContentAdminDirectory implements ContentAdminDirectoryPort {
  constructor(private emails: string[] = []) {}

  async listActiveContentAdminEmails(): Promise<string[]> {
    return this.emails
  }

  setEmails(emails: string[]): void {
    this.emails = emails
  }
}

/**
 * Fake de EmailSenderPort — guarda os e-mails enviados em memória pra
 * asserção nos testes. `failFor` permite simular falha isolada de um
 * destinatário específico (testa o Promise.allSettled do use case).
 */
export class FakeEmailSender implements EmailSenderPort {
  readonly sent: EmailMessageInput[] = []
  private failFor: Set<string> = new Set()

  async send(input: EmailMessageInput): Promise<void> {
    if (this.failFor.has(input.to)) {
      throw new Error(`Falha simulada ao enviar e-mail para ${input.to}`)
    }
    this.sent.push(input)
  }

  setFailFor(emails: string[]): void {
    this.failFor = new Set(emails)
  }
}
