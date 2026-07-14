import { DataSource, Repository } from 'typeorm'

import { WebauthnCredentialEntity } from '../../../../database/entities/webauthn-credential.entity'
import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { WebauthnCredential } from '../../domain/entities/auth.entities'
import type {
  CreateWebauthnCredentialInput,
  WebauthnCredentialRepository,
} from '../../domain/repositories/auth.repository'
import { toDomainWebauthnCredential } from './mappers'

/**
 * Única implementação deste módulo autorizada a importar TypeORM/DataSource
 * pra WebauthnCredential (ver apps/api/CLAUDE.md).
 */
export class WebauthnCredentialTypeOrmRepository implements WebauthnCredentialRepository {
  private readonly credentials: Repository<WebauthnCredentialEntity>

  constructor(private readonly dataSource: DataSource) {
    this.credentials = dataSource.getRepository(WebauthnCredentialEntity)
  }

  async create(
    input: CreateWebauthnCredentialInput,
  ): Promise<WebauthnCredential> {
    const entity = this.credentials.create({
      userId: input.userId,
      credentialId: input.credentialId,
      publicKey: input.publicKey,
      signCount: input.signCount,
      transports: input.transports,
      label: input.label,
      lastUsedAt: null,
    })
    const saved = await this.credentials.save(entity)
    return toDomainWebauthnCredential(saved)
  }

  async findByCredentialId(
    credentialId: string,
  ): Promise<WebauthnCredential | null> {
    const entity = await this.credentials.findOne({ where: { credentialId } })
    return entity ? toDomainWebauthnCredential(entity) : null
  }

  async findByUserId(userId: string): Promise<WebauthnCredential[]> {
    const entities = await this.credentials.find({
      where: { userId },
      order: { createdAt: 'ASC' },
    })
    return entities.map(toDomainWebauthnCredential)
  }

  async updateSignCount(
    id: string,
    signCount: number,
    lastUsedAt: Date,
  ): Promise<WebauthnCredential> {
    await this.credentials.update(id, { signCount, lastUsedAt })
    const updated = await this.credentials.findOne({ where: { id } })
    if (!updated) {
      throw new NotFoundError(`Credencial ${id} não encontrada`)
    }
    return toDomainWebauthnCredential(updated)
  }

  async delete(id: string, userId: string): Promise<boolean> {
    // Filtra por id E userId na própria query (nunca só id) — garante no
    // banco que um usuário nunca remove a credencial de outra pessoa (ver
    // domain/repositories/auth.repository.ts).
    const result = await this.credentials.delete({ id, userId })
    return (result.affected ?? 0) > 0
  }
}
