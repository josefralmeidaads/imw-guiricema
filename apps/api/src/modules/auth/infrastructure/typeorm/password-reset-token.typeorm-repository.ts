import { DataSource, MoreThan, Repository } from 'typeorm'

import { PasswordResetTokenEntity } from '../../../../database/entities/password-reset-token.entity'
import type { PasswordResetToken } from '../../domain/entities/auth.entities'
import type {
  CreatePasswordResetTokenInput,
  PasswordResetTokenRepository,
} from '../../domain/repositories/auth.repository'
import { toDomainPasswordResetToken } from './mappers'

export class PasswordResetTokenTypeOrmRepository implements PasswordResetTokenRepository {
  private readonly passwordResetTokens: Repository<PasswordResetTokenEntity>

  constructor(private readonly dataSource: DataSource) {
    this.passwordResetTokens = dataSource.getRepository(
      PasswordResetTokenEntity,
    )
  }

  async create(
    input: CreatePasswordResetTokenInput,
  ): Promise<PasswordResetToken> {
    const entity = this.passwordResetTokens.create({
      userId: input.userId,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
      used: false,
    })
    const saved = await this.passwordResetTokens.save(entity)
    return toDomainPasswordResetToken(saved)
  }

  async findByTokenHash(tokenHash: string): Promise<PasswordResetToken | null> {
    const entity = await this.passwordResetTokens.findOne({
      where: { tokenHash },
    })
    return entity ? toDomainPasswordResetToken(entity) : null
  }

  // Mesma técnica atômica de RefreshTokenTypeOrmRepository.revokeIfActive —
  // `UPDATE ... WHERE id = ? AND used = false AND expires_at > now()` num
  // único round-trip, nunca "ler, decidir, depois marcar used" em passos
  // separados (ver ResetPasswordUseCase e o comentário na interface de
  // domínio).
  async consumeIfActive(id: string): Promise<boolean> {
    const result = await this.passwordResetTokens.update(
      { id, used: false, expiresAt: MoreThan(new Date()) },
      { used: true },
    )
    return (result.affected ?? 0) > 0
  }

  async invalidateAllForUser(userId: string): Promise<void> {
    await this.passwordResetTokens.update(
      { userId, used: false },
      { used: true },
    )
  }
}
