import { type DataSource, In, IsNull, Not } from 'typeorm'

import { UserEntity } from '../../../../database/entities/user.entity'
import type {
  ActiveUserMusic,
  UserContact,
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

  async findContactsByIds(userIds: string[]): Promise<UserContact[]> {
    if (userIds.length === 0) return []
    const users = await this.dataSource.getRepository(UserEntity).find({
      where: { id: In(userIds) },
    })
    return users.map((user) => ({
      id: user.id,
      name: user.name,
      phone: user.phone,
      gender: user.gender,
    }))
  }

  async findRemovedUserIds(userIds: string[]): Promise<Set<string>> {
    if (userIds.length === 0) return new Set()
    const users = await this.dataSource.getRepository(UserEntity).find({
      where: { id: In(userIds), deletedAt: Not(IsNull()) },
    })
    return new Set(users.map((user) => user.id))
  }
}
