import { type DataSource, IsNull, Not } from 'typeorm'

import { UserEntity } from '../../../../database/entities/user.entity'
import type {
  GceuRecipient,
  GceuRecipientDirectoryPort,
} from '../../domain/services/gceu-recipient-directory.port'

/**
 * Implementação do port próprio do módulo — consulta a tabela `user`
 * diretamente (mesma tabela de auth, sem duplicar cadastro), mas nunca
 * importa `modules/auth/infrastructure` (ver domain/services/
 * gceu-recipient-directory.port.ts e o mesmo padrão em
 * escalacoes/infrastructure/typeorm/user-directory.typeorm-adapter.ts).
 */
export class GceuRecipientDirectoryTypeOrmAdapter implements GceuRecipientDirectoryPort {
  constructor(private readonly dataSource: DataSource) {}

  async listRecipients(): Promise<GceuRecipient[]> {
    const users = await this.dataSource.getRepository(UserEntity).find({
      where: { isActive: true, phone: Not(IsNull()) },
      order: { name: 'ASC' },
    })
    return users
      .filter((user): user is UserEntity & { phone: string } =>
        Boolean(user.phone),
      )
      .map((user) => ({ id: user.id, name: user.name, phone: user.phone }))
  }

  async findRecipientById(id: string): Promise<GceuRecipient | null> {
    const user = await this.dataSource
      .getRepository(UserEntity)
      .findOne({ where: { id } })
    if (!user?.phone) return null
    return { id: user.id, name: user.name, phone: user.phone }
  }
}
