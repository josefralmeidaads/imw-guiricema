import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { Post } from '../../domain/entities/posts-events.entities'
import type { PostRepository } from '../../domain/repositories/posts-events.repository'

interface Input {
  id: string
}

/**
 * Usado exclusivamente pela rota pública `GET /posts/:id`. Buscar um post
 * rascunho por id aqui responde 404 como se ele não existisse — nunca vaza
 * que o registro existe mas está `draft` (ver specs/posts-eventos-crud.md).
 * A própria query do repository já filtra `status = 'published'`, então não
 * há branch de "achei mas está draft" pra vazar informação por acidente.
 */
export class GetPublishedPostUseCase {
  constructor(private readonly repository: PostRepository) {}

  async execute({ id }: Input): Promise<Post> {
    const post = await this.repository.findPublishedById(id)
    if (!post) throw new NotFoundError('Post não encontrado')

    return post
  }
}
