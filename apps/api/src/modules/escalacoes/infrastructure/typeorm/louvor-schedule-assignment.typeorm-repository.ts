import { Between, DataSource, In, LessThan, Repository } from 'typeorm'

import { LouvorScheduleAssignmentEntity } from '../../../../database/entities/louvor-schedule-assignment.entity'
import { UserEntity } from '../../../../database/entities/user.entity'
import type {
  LouvorScheduleAssignment,
  LouvorScheduleFunction,
} from '../../domain/entities/louvor.entities'
import { LouvorAssignmentConflictError } from '../../domain/errors/louvor-assignment-conflict.error'
import type {
  CreateLouvorScheduleAssignmentInput,
  LouvorScheduleAssignmentRepository,
  UpdateLouvorScheduleAssignmentInput,
} from '../../domain/repositories/louvor-schedule-assignment.repository'
import { fromDateOnlyString, toDateOnlyString } from './date-only'
import { toDomainLouvorScheduleAssignment } from './louvor-mappers'
import { isUniqueViolation } from './postgres-errors'

/**
 * Unica implementacao deste modulo autorizada a importar TypeORM/DataSource
 * pra Louvor -- sibling de ScheduleAssignmentTypeOrmRepository (Midia).
 */
export class LouvorScheduleAssignmentTypeOrmRepository implements LouvorScheduleAssignmentRepository {
  private readonly assignments: Repository<LouvorScheduleAssignmentEntity>

  constructor(private readonly dataSource: DataSource) {
    this.assignments = dataSource.getRepository(LouvorScheduleAssignmentEntity)
  }

  private async resolveUserNames(
    userIds: string[],
  ): Promise<Map<string, string>> {
    if (userIds.length === 0) return new Map()
    const users = await this.dataSource
      .getRepository(UserEntity)
      .findBy({ id: In(userIds) })
    return new Map(users.map((user) => [user.id, user.name]))
  }

  private async toDomainList(
    entities: LouvorScheduleAssignmentEntity[],
  ): Promise<LouvorScheduleAssignment[]> {
    const names = await this.resolveUserNames([
      ...new Set(entities.map((entity) => entity.userId)),
    ])
    return entities.map((entity) =>
      toDomainLouvorScheduleAssignment(entity, names.get(entity.userId) ?? '-'),
    )
  }

  private monthRange(month: number, year: number): [string, string] {
    const from = new Date(Date.UTC(year, month - 1, 1))
    const to = new Date(Date.UTC(year, month, 0))
    return [toDateOnlyString(from), toDateOnlyString(to)]
  }

  async listByMonth(
    month: number,
    year: number,
  ): Promise<LouvorScheduleAssignment[]> {
    const [from, to] = this.monthRange(month, year)

    const entities = await this.assignments.find({
      where: {
        serviceDate: Between(from as unknown as Date, to as unknown as Date),
      },
      order: { serviceDate: 'ASC' },
    })
    return this.toDomainList(entities)
  }

  async existsAnyForMonth(month: number, year: number): Promise<boolean> {
    const [from, to] = this.monthRange(month, year)

    const count = await this.assignments.count({
      where: {
        serviceDate: Between(from as unknown as Date, to as unknown as Date),
      },
    })
    return count > 0
  }

  async softDeleteAllForMonth(month: number, year: number): Promise<void> {
    const [from, to] = this.monthRange(month, year)

    await this.assignments.softDelete({
      serviceDate: Between(from as unknown as Date, to as unknown as Date),
    })
  }

  async listAppearancesBefore(
    beforeDate: Date,
  ): Promise<
    { userId: string; serviceDate: Date; function: LouvorScheduleFunction }[]
  > {
    const entities = await this.assignments.find({
      where: {
        serviceDate: LessThan(toDateOnlyString(beforeDate) as unknown as Date),
      },
      select: ['userId', 'serviceDate', 'function'],
    })
    return entities.map((entity) => ({
      userId: entity.userId,
      serviceDate: fromDateOnlyString(entity.serviceDate),
      function: entity.function as LouvorScheduleFunction,
    }))
  }

  async create(
    input: CreateLouvorScheduleAssignmentInput,
  ): Promise<LouvorScheduleAssignment> {
    const entity = this.assignments.create({
      serviceDate: toDateOnlyString(input.serviceDate) as unknown as Date,
      function: input.function,
      userId: input.userId,
      source: input.source,
      createdById: input.createdById,
    })

    try {
      const saved = await this.assignments.save(entity)
      const [domain] = await this.toDomainList([saved])
      return domain as LouvorScheduleAssignment
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new LouvorAssignmentConflictError()
      }
      throw error
    }
  }

  async createMany(
    inputs: CreateLouvorScheduleAssignmentInput[],
  ): Promise<LouvorScheduleAssignment[]> {
    return this.dataSource.transaction(async (manager) => {
      const entities = inputs.map((input) =>
        manager.create(LouvorScheduleAssignmentEntity, {
          serviceDate: toDateOnlyString(input.serviceDate) as unknown as Date,
          function: input.function,
          userId: input.userId,
          source: input.source,
          createdById: input.createdById,
        }),
      )

      try {
        const saved = await manager.save(
          LouvorScheduleAssignmentEntity,
          entities,
        )
        return this.toDomainList(saved)
      } catch (error) {
        if (isUniqueViolation(error)) {
          throw new LouvorAssignmentConflictError()
        }
        throw error
      }
    })
  }

  async update(
    id: string,
    input: UpdateLouvorScheduleAssignmentInput,
  ): Promise<LouvorScheduleAssignment> {
    const patch: Partial<LouvorScheduleAssignmentEntity> = {}
    if (input.serviceDate !== undefined) {
      patch.serviceDate = toDateOnlyString(input.serviceDate) as unknown as Date
    }
    if (input.function !== undefined) patch.function = input.function
    if (input.userId !== undefined) patch.userId = input.userId

    try {
      if (Object.keys(patch).length > 0) {
        await this.assignments.update(id, patch)
      }
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new LouvorAssignmentConflictError()
      }
      throw error
    }

    const updated = await this.assignments.findOneOrFail({ where: { id } })
    const [domain] = await this.toDomainList([updated])
    return domain as LouvorScheduleAssignment
  }

  async softDelete(id: string): Promise<void> {
    await this.assignments.softDelete(id)
  }

  async findById(id: string): Promise<LouvorScheduleAssignment | null> {
    const entity = await this.assignments.findOne({ where: { id } })
    if (!entity) return null
    const [domain] = await this.toDomainList([entity])
    return domain ?? null
  }
}
