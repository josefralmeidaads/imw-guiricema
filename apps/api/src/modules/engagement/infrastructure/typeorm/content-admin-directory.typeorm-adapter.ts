import type { DataSource } from 'typeorm'
import { In } from 'typeorm'

import { UserEntity } from '../../../../database/entities/user.entity'
import type { ContentAdminDirectoryPort } from '../../domain/services/content-admin-directory.port'

/**
 * Implementação do port próprio do módulo — consulta a tabela `user`
 * diretamente (mesma tabela de auth, sem duplicar cadastro), mas nunca
 * importa `modules/auth/infrastructure` (ver domain/services/content-admin-directory.port.ts).
 */
export class ContentAdminDirectoryTypeOrmAdapter implements ContentAdminDirectoryPort {
  constructor(private readonly dataSource: DataSource) {}

  async listActiveContentAdminEmails(): Promise<string[]> {
    const users = await this.dataSource.getRepository(UserEntity).find({
      where: { role: In(['content_admin', 'super_admin']), isActive: true },
    })
    return users.map((user) => user.email)
  }
}
