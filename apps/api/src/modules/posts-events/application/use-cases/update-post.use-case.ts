import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { Post } from '../../domain/entities/posts-events.entities'
import type {
  PostRepository,
  UpdatePostInput,
} from '../../domain/repositories/posts-events.repository'

interface Input {
  id: string
  changes: UpdatePostInput
}

export class UpdatePostUseCase {
  constructor(private readonly repository: PostRepository) {}

  async execute({ id, changes }: Input): Promise<Post> {
    const existing = await this.repository.findById(id)
    if (!existing) throw new NotFoundError('Post não encontrado')

    return this.repository.update(id, changes)
  }
}
