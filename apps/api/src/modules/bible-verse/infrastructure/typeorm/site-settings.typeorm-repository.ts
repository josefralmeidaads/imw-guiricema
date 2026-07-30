import type { DataSource } from 'typeorm'

import { SiteSettingsEntity } from '../../../../database/entities/site-settings.entity'
import type { BibleVersion } from '../../domain/entities/bible-verse.entities'
import type { SiteSettingsRepository } from '../../domain/repositories/site-settings.repository'

const SETTINGS_ROW_ID = 'main'

/**
 * Única implementação deste módulo autorizada a importar TypeORM/DataSource
 * (ver apps/api/CLAUDE.md). Linha única (`id = 'main'`) — sem seed, a coluna
 * default do banco (`nvi`) já cobre a leitura antes de qualquer PATCH.
 */
export class SiteSettingsTypeOrmRepository implements SiteSettingsRepository {
  constructor(private readonly dataSource: DataSource) {}

  async getBibleVersion(): Promise<BibleVersion> {
    const repository = this.dataSource.getRepository(SiteSettingsEntity)
    const row = await repository.findOne({ where: { id: SETTINGS_ROW_ID } })
    return (row?.bibleVersion ?? 'nvi') as BibleVersion
  }

  async setBibleVersion(version: BibleVersion): Promise<void> {
    const repository = this.dataSource.getRepository(SiteSettingsEntity)
    await repository.upsert({ id: SETTINGS_ROW_ID, bibleVersion: version }, [
      'id',
    ])
  }
}
