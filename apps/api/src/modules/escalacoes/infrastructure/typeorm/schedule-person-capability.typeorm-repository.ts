import type { DataSource, Repository } from 'typeorm'

import { SchedulePersonCapabilityEntity } from '../../../../database/entities/schedule-person-capability.entity'
import type { ScheduleFunctionCapability } from '../../domain/entities/escalacoes.entities'
import type {
  ScheduleCapabilityEntry,
  SchedulePersonCapabilityRepository,
} from '../../domain/repositories/schedule-person-capability.repository'

export class SchedulePersonCapabilityTypeOrmRepository implements SchedulePersonCapabilityRepository {
  private readonly capabilities: Repository<SchedulePersonCapabilityEntity>

  constructor(dataSource: DataSource) {
    this.capabilities = dataSource.getRepository(SchedulePersonCapabilityEntity)
  }

  async listAll(): Promise<ScheduleCapabilityEntry[]> {
    const entities = await this.capabilities.find()
    return entities.map((entity) => ({
      userId: entity.userId,
      capability: entity.capability as ScheduleFunctionCapability,
    }))
  }

  async upsertMany(entries: ScheduleCapabilityEntry[]): Promise<void> {
    if (entries.length === 0) return
    await this.capabilities.upsert(
      entries.map((entry) => ({
        userId: entry.userId,
        capability: entry.capability,
      })),
      ['userId'],
    )
  }
}
