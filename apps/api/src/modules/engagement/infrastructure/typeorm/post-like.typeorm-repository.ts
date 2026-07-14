import type { DataSource } from 'typeorm'

import { PostLikeEntity } from '../../../../database/entities/post-like.entity'
import type {
  PostLikeRepository,
  ToggleLikeResult,
} from '../../domain/repositories/engagement.repository'
import { isUniqueViolation } from './postgres-errors'

/**
 * Única implementação deste módulo autorizada a importar TypeORM/DataSource
 * (ver apps/api/CLAUDE.md). Controllers e use cases dependem só de
 * PostLikeRepository.
 */
export class PostLikeTypeOrmRepository implements PostLikeRepository {
  constructor(private readonly dataSource: DataSource) {}

  /**
   * Toggle atômico (ver specs/post-engagement.md, "Regra de domínio
   * sensível: toggle de curtida") — tudo numa única transação:
   * 1. DELETE ... RETURNING id. Se alguma linha foi removida, já era
   *    curtida → "descurtiu", retorna sem tentar inserir.
   * 2. 0 linhas removidas → tenta INSERT.
   * 3. Corrida real entre duas transações concorrentes (ambas viram 0
   *    linhas no DELETE e tentam o INSERT quase ao mesmo tempo): a
   *    segunda esbarra na constraint única (post_id, visitor_id) —
   *    NUNCA deixamos isso vazar como QueryFailedError/500 (ver critério
   *    de aceite do spec), tratamos como "já curtido", que é o estado
   *    real do banco depois da corrida. Ver post-like.typeorm-repository.spec.ts
   *    pro teste que reproduz essa corrida.
   */
  async toggle(postId: string, visitorId: string): Promise<ToggleLikeResult> {
    return this.dataSource.transaction(async (manager) => {
      const deleted = await manager
        .createQueryBuilder()
        .delete()
        .from(PostLikeEntity)
        .where('post_id = :postId AND visitor_id = :visitorId', {
          postId,
          visitorId,
        })
        .returning('id')
        .execute()

      const deletedRows = (deleted.raw as unknown[] | undefined) ?? []
      if (deletedRows.length > 0) {
        return { liked: false }
      }

      try {
        await manager.insert(PostLikeEntity, { postId, visitorId })
        return { liked: true }
      } catch (error) {
        if (isUniqueViolation(error)) {
          return { liked: true }
        }
        throw error
      }
    })
  }

  async countByPost(postId: string): Promise<number> {
    return this.dataSource
      .getRepository(PostLikeEntity)
      .count({ where: { postId } })
  }

  async existsForVisitor(postId: string, visitorId: string): Promise<boolean> {
    const count = await this.dataSource
      .getRepository(PostLikeEntity)
      .count({ where: { postId, visitorId } })
    return count > 0
  }
}
