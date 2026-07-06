import { DataSource, Repository } from 'typeorm'

import { RefreshTokenEntity } from '../../../../database/entities/refresh-token.entity'
import type { RefreshToken } from '../../domain/entities/auth.entities'
import type {
  CreateRefreshTokenInput,
  RefreshTokenRepository,
} from '../../domain/repositories/auth.repository'
import { toDomainRefreshToken } from './mappers'

export class RefreshTokenTypeOrmRepository implements RefreshTokenRepository {
  private readonly refreshTokens: Repository<RefreshTokenEntity>

  constructor(private readonly dataSource: DataSource) {
    this.refreshTokens = dataSource.getRepository(RefreshTokenEntity)
  }

  async create(input: CreateRefreshTokenInput): Promise<RefreshToken> {
    const entity = this.refreshTokens.create({
      userId: input.userId,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
      revoked: false,
    })
    const saved = await this.refreshTokens.save(entity)
    return toDomainRefreshToken(saved)
  }

  async findByTokenHash(tokenHash: string): Promise<RefreshToken | null> {
    const entity = await this.refreshTokens.findOne({ where: { tokenHash } })
    return entity ? toDomainRefreshToken(entity) : null
  }

  async revokeIfActive(id: string): Promise<boolean> {
    const result = await this.refreshTokens.update(
      { id, revoked: false },
      { revoked: true },
    )
    return (result.affected ?? 0) > 0
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.refreshTokens.update(
      { userId, revoked: false },
      { revoked: true },
    )
  }
}
