import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type {
  Post,
  PostStatus,
} from '../../domain/entities/posts-events.entities'
import type { PostRepository } from '../../domain/repositories/posts-events.repository'

interface Input {
  id: string
  status: PostStatus
}

/**
 * Publicar/despublicar é ação explícita e separada de criar/editar (ver
 * specs/posts-eventos-crud.md). `publishedAt` é gravado apenas na primeira
 * transição para 'published' e nunca é limpo ao despublicar — preserva
 * histórico de quando o post foi publicado pela primeira vez.
 */
export class PublishPostUseCase {
  constructor(private readonly repository: PostRepository) {}

  async execute({ id, status }: Input): Promise<Post> {
    const existing = await this.repository.findById(id)
    if (!existing) throw new NotFoundError('Post não encontrado')

    const publishedAt =
      status === 'published' && !existing.publishedAt
        ? new Date()
        : existing.publishedAt

    return this.repository.updateStatus(id, status, publishedAt)
  }
}
