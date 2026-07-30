import type { DataSource, Repository } from 'typeorm'

import { LouvorPersonCapabilityEntity } from '../../../../database/entities/louvor-person-capability.entity'
import type {
  LouvorBaseFunction,
  LouvorInstrument,
} from '../../domain/entities/louvor.entities'
import type {
  LouvorCapabilityEntry,
  LouvorPersonCapabilityRepository,
} from '../../domain/repositories/louvor-person-capability.repository'

export class LouvorPersonCapabilityTypeOrmRepository implements LouvorPersonCapabilityRepository {
  private readonly capabilities: Repository<LouvorPersonCapabilityEntity>

  constructor(dataSource: DataSource) {
    this.capabilities = dataSource.getRepository(LouvorPersonCapabilityEntity)
  }

  async listAll(): Promise<LouvorCapabilityEntry[]> {
    const entities = await this.capabilities.find()
    return entities.map((entity) => ({
      userId: entity.userId,
      functions: (entity.functions ?? []).filter(
        Boolean,
      ) as LouvorBaseFunction[],
      instruments: (entity.instruments ?? []).filter(
        Boolean,
      ) as LouvorInstrument[],
      isMinistrante: entity.isMinistrante,
      ministranteFirstSundayOfMonth: entity.ministranteFirstSundayOfMonth,
    }))
  }

  async upsertMany(entries: LouvorCapabilityEntry[]): Promise<void> {
    if (entries.length === 0) return
    await this.capabilities.upsert(
      entries.map((entry) => ({
        userId: entry.userId,
        functions: entry.functions,
        instruments: entry.instruments,
        isMinistrante: entry.isMinistrante,
        ministranteFirstSundayOfMonth: entry.ministranteFirstSundayOfMonth,
      })),
      ['userId'],
    )
  }
}
