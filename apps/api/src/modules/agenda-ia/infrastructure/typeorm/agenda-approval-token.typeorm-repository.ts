import { DataSource, IsNull, MoreThan, Repository } from 'typeorm'

import { AgendaApprovalTokenEntity } from '../../../../database/entities/agenda-approval-token.entity'
import type { AgendaApprovalToken } from '../../domain/entities/agenda-ia.entities'
import type {
  AgendaApprovalTokenRepository,
  CreateAgendaApprovalTokenInput,
} from '../../domain/repositories/agenda-ia.repository'
import { toDomainAgendaApprovalToken } from './mappers'

export class AgendaApprovalTokenTypeOrmRepository implements AgendaApprovalTokenRepository {
  private readonly tokens: Repository<AgendaApprovalTokenEntity>

  constructor(private readonly dataSource: DataSource) {
    this.tokens = dataSource.getRepository(AgendaApprovalTokenEntity)
  }

  async create(
    input: CreateAgendaApprovalTokenInput,
  ): Promise<AgendaApprovalToken> {
    const entity = this.tokens.create({
      postId: input.postId,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
      usedAt: null,
    })
    const saved = await this.tokens.save(entity)
    return toDomainAgendaApprovalToken(saved)
  }

  async findByTokenHash(
    tokenHash: string,
  ): Promise<AgendaApprovalToken | null> {
    const entity = await this.tokens.findOne({ where: { tokenHash } })
    return entity ? toDomainAgendaApprovalToken(entity) : null
  }

  // Mesma técnica atômica de PasswordResetTokenTypeOrmRepository.consumeIfActive.
  async consumeIfActive(id: string): Promise<boolean> {
    const result = await this.tokens.update(
      { id, usedAt: IsNull(), expiresAt: MoreThan(new Date()) },
      { usedAt: new Date() },
    )
    return (result.affected ?? 0) > 0
  }
}
