import type { Post } from '../../domain/entities/posts-events.entities'
import type {
  CreatePostInput,
  PostRepository,
} from '../../domain/repositories/posts-events.repository'

/**
 * Todo post nasce `draft` — CreatePostInput nem tem campo `status`, então não
 * há como o cliente influenciar isso por aqui (ver createPostSchema em
 * packages/shared/schemas/post.ts, que também não aceita esse campo).
 */
export class CreatePostUseCase {
  constructor(private readonly repository: PostRepository) {}

  async execute(input: CreatePostInput): Promise<Post> {
    return this.repository.create(input)
  }
}
