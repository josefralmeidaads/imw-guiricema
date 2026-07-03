import type { PostRepository } from '../../domain/repositories/posts-events.repository'
import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'

interface Input {
  id: string
}

/** Excluir post é sempre soft delete — PostEntity tem @DeleteDateColumn. */
export class DeletePostUseCase {
  constructor(private readonly repository: PostRepository) {}

  async execute({ id }: Input): Promise<void> {
    const existing = await this.repository.findById(id)
    if (!existing) throw new NotFoundError('Post não encontrado')

    await this.repository.softDelete(id)
  }
}
