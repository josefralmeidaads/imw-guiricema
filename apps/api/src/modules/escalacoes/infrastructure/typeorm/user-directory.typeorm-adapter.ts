import type { DataSource } from 'typeorm'

import { UserEntity } from '../../../../database/entities/user.entity'
import type {
  ActiveUserMusic,
  UserDirectoryPort,
} from '../../domain/services/user-directory.port'

/**
 * Implementação do port próprio do módulo — consulta a tabela `user`
 * diretamente (mesma tabela de auth, sem duplicar cadastro), mas nunca
 * importa `modules/auth/infrastructure` (ver domain/services/user-directory.port.ts).
 */
export class UserDirectoryTypeOrmAdapter implements UserDirectoryPort {
  constructor(private readonly dataSource: DataSource) {}

  async listActiveUserMusic(): Promise<ActiveUserMusic[]> {
    const users = await this.dataSource.getRepository(UserEntity).find({
      where: { role: 'user_music', isActive: true },
      // Ordem determinística — essencial pro rodízio ser reproduzível (ver
      // .claude/skills/escala-rodizio-mensal/SKILL.md).
      order: { createdAt: 'ASC', name: 'ASC' },
    })
    return users.map((user) => ({ id: user.id, name: user.name }))
  }
}
