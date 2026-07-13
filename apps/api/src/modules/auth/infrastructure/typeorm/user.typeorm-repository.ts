import { DataSource, Repository } from 'typeorm'

import { UserEntity } from '../../../../database/entities/user.entity'
import {
  ConflictError,
  NotFoundError,
} from '../../../../shared-kernel/errors/domain-errors'
import type { User, UserRole } from '../../domain/entities/auth.entities'
import type {
  CreateUserInput,
  HardDeleteUserInput,
  UpdateUserProfileInput,
  UserRepository,
} from '../../domain/repositories/auth.repository'
import { toDomainUser } from './mappers'
import { isUniqueViolation } from './postgres-errors'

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

  async findByGoogleId(googleId: string): Promise<User | null> {
    const entity = await this.users.findOne({ where: { googleId } })
    return entity ? toDomainUser(entity) : null
  }

  async findAll(): Promise<User[]> {
    const entities = await this.users.find({ order: { createdAt: 'ASC' } })
    return entities.map(toDomainUser)
  }

  async create(input: CreateUserInput): Promise<User> {
    const entity = this.users.create({
      name: input.name,
      email: input.email,
      passwordHash: input.passwordHash,
      googleId: input.googleId,
      role: input.role,
      phone: input.phone ?? null,
      gender: input.gender ?? null,
    })

    try {
      const saved = await this.users.save(entity)
      return toDomainUser(saved)
    } catch (error) {
      // Nunca deixa a violação da constraint única (email ou google_id)
      // estourar como QueryFailedError cru pro cliente — RegisterUserUseCase
      // e GoogleLoginUseCase já fazem uma pré-checagem via findByEmail, mas
      // este catch cobre a corrida entre a leitura e o INSERT (tráfego baixo
      // o bastante pra não justificar transação com lock).
      if (isUniqueViolation(error)) {
        throw new ConflictError('Já existe uma conta com este e-mail')
      }
      throw error
    }
  }

  async linkGoogleId(id: string, googleId: string): Promise<User> {
    await this.users.update(id, { googleId })
    const updated = await this.users.findOne({ where: { id } })
    if (!updated) {
      throw new NotFoundError(`Usuário ${id} não encontrado`)
    }
    return toDomainUser(updated)
  }

  async updateRole(id: string, role: UserRole): Promise<User> {
    await this.users.update(id, { role })
    const updated = await this.users.findOne({ where: { id } })
    if (!updated) {
      throw new NotFoundError(`Usuário ${id} não encontrado`)
    }
    return toDomainUser(updated)
  }

  async updateProfile(
    id: string,
    input: UpdateUserProfileInput,
  ): Promise<User> {
    await this.users.update(id, {
      phone: input.phone,
      gender: input.gender,
    })
    const updated = await this.users.findOne({ where: { id } })
    if (!updated) {
      throw new NotFoundError(`Usuário ${id} não encontrado`)
    }
    return toDomainUser(updated)
  }

  async setActive(id: string, isActive: boolean): Promise<User> {
    await this.users.update(id, { isActive })
    const updated = await this.users.findOne({ where: { id } })
    if (!updated) {
      throw new NotFoundError(`Usuário ${id} não encontrado`)
    }
    return toDomainUser(updated)
  }

  async updatePassword(id: string, passwordHash: string): Promise<User> {
    await this.users.update(id, { passwordHash })
    const updated = await this.users.findOne({ where: { id } })
    if (!updated) {
      throw new NotFoundError(`Usuário ${id} não encontrado`)
    }
    return toDomainUser(updated)
  }

  async hardDelete(id: string, input: HardDeleteUserInput): Promise<User> {
    await this.users.update(id, {
      name: input.name,
      email: input.email,
      phone: null,
      googleId: null,
      passwordHash: null,
      gender: null,
      isActive: false,
      deletedAt: input.deletedAt,
    })
    const updated = await this.users.findOne({ where: { id } })
    if (!updated) {
      throw new NotFoundError(`Usuário ${id} não encontrado`)
    }
    return toDomainUser(updated)
  }

  async touchLastLogin(id: string): Promise<void> {
    await this.users.update(id, { lastLoginAt: new Date() })
  }
}
