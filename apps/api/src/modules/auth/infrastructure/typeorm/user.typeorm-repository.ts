import { DataSource, Repository } from 'typeorm'
import type { UserRepository } from '../../domain/repositories/auth.repository'
import type { User } from '../../domain/entities/auth.entities'
import { UserEntity } from '../../../../database/entities/user.entity'
import { toDomainUser } from './mappers'

/**
 * Única implementação deste módulo autorizada a importar TypeORM/DataSource
 * (ver apps/api/CLAUDE.md).
 */
export class UserTypeOrmRepository implements UserRepository {
  private readonly users: Repository<UserEntity>

  constructor(private readonly dataSource: DataSource) {
    this.users = dataSource.getRepository(UserEntity)
  }

  async findByEmail(email: string): Promise<User | null> {
    const entity = await this.users.findOne({ where: { email } })
    return entity ? toDomainUser(entity) : null
  }

  async findById(id: string): Promise<User | null> {
    const entity = await this.users.findOne({ where: { id } })
    return entity ? toDomainUser(entity) : null
  }

  async touchLastLogin(id: string): Promise<void> {
    await this.users.update(id, { lastLoginAt: new Date() })
  }
}
