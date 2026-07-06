import type { Post } from '../../domain/entities/posts-events.entities'
import type {
  ListPostsFilter,
  PostRepository,
} from '../../domain/repositories/posts-events.repository'

/**
 * Único use case de listagem para as rotas pública e admin — evita duas
 * classes quase idênticas (ver specs/posts-eventos-crud.md). Quem decide o
 * filtro é o controller: a rota pública SEMPRE chama com
 * `status: 'published'` fixo (nunca aceita `status` vindo do cliente); a
 * rota admin repassa o filtro completo vindo da query.
 */
export class ListPostsUseCase {
  constructor(private readonly repository: PostRepository) {}

  async execute(filter: ListPostsFilter): Promise<Post[]> {
    return this.repository.list(filter)
  }
}
