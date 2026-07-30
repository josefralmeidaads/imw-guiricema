import { type DataSource, In, IsNull, Not } from 'typeorm'

import { UserEntity } from '../../../../database/entities/user.entity'
import type {
  ActiveLouvorMember,
  LouvorUserDirectoryPort,
} from '../../domain/services/louvor-user-directory.port'
import type { UserContact } from '../../domain/services/user-directory.port'

const LOUVOR_MEMBER_ROLES = [
  'louvor_vocal',
  'louvor_back_vocal',
  'louvor_instrumental',
] as const

/**
 * Implementacao do port proprio do submenu Louvor -- consulta a MESMA
 * tabela `user` (sem duplicar cadastro), mas com outra query de role (ver
 * domain/services/louvor-user-directory.port.ts). Nunca importa
 * modules/auth/infrastructure (mesmo limite de modulo de
 * UserDirectoryTypeOrmAdapter, Midia).
 */
export class LouvorUserDirectoryTypeOrmAdapter implements LouvorUserDirectoryPort {
  constructor(private readonly dataSource: DataSource) {}

  async listActiveLouvorMembers(): Promise<ActiveLouvorMember[]> {
    const users = await this.dataSource.getRepository(UserEntity).find({
      where: { role: In([...LOUVOR_MEMBER_ROLES]), isActive: true },
      order: { createdAt: 'ASC', name: 'ASC' },
    })
    return users.map((user) => ({ id: user.id, name: user.name }))
  }

  async findContactsByIds(userIds: string[]): Promise<UserContact[]> {
    if (userIds.length === 0) return []
    const users = await this.dataSource
      .getRepository(UserEntity)
      .find({ where: { id: In(userIds) } })
    return users.map((user) => ({
      id: user.id,
      name: user.name,
      phone: user.phone,
      gender: user.gender,
    }))
  }

  async findRemovedUserIds(userIds: string[]): Promise<Set<string>> {
    if (userIds.length === 0) return new Set()
    const users = await this.dataSource
      .getRepository(UserEntity)
      .find({ where: { id: In(userIds), deletedAt: Not(IsNull()) } })
    return new Set(users.map((user) => user.id))
  }
}
