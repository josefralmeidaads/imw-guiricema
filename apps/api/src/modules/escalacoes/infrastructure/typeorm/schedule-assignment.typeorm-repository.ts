import { Between, DataSource, In, LessThan, Repository } from 'typeorm'

import { ScheduleAssignmentEntity } from '../../../../database/entities/schedule-assignment.entity'
import { UserEntity } from '../../../../database/entities/user.entity'
import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type {
  ScheduleAssignment,
  ScheduleFunction,
} from '../../domain/entities/escalacoes.entities'
import { ScheduleAssignmentConflictError } from '../../domain/errors/schedule-assignment-conflict.error'
import type {
  CreateScheduleAssignmentInput,
  ScheduleAssignmentRepository,
  UpdateScheduleAssignmentInput,
} from '../../domain/repositories/schedule-assignment.repository'
import { fromDateOnlyString, toDateOnlyString } from './date-only'
import { toDomainScheduleAssignment } from './mappers'
import { isUniqueViolation } from './postgres-errors'

/**
 * Única implementação deste módulo autorizada a importar TypeORM/DataSource
 * (ver apps/api/CLAUDE.md). Controllers e use cases dependem só de
 * ScheduleAssignmentRepository.
 */
export class ScheduleAssignmentTypeOrmRepository implements ScheduleAssignmentRepository {
  private readonly scheduleAssignments: Repository<ScheduleAssignmentEntity>

  constructor(private readonly dataSource: DataSource) {
    this.scheduleAssignments = dataSource.getRepository(
      ScheduleAssignmentEntity,
    )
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
    entities: ScheduleAssignmentEntity[],
  ): Promise<ScheduleAssignment[]> {
    const names = await this.resolveUserNames([
      ...new Set(entities.map((entity) => entity.userId)),
    ])
    return entities.map((entity) =>
      toDomainScheduleAssignment(entity, names.get(entity.userId) ?? '—'),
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
  ): Promise<ScheduleAssignment[]> {
    const [from, to] = this.monthRange(month, year)

    const entities = await this.scheduleAssignments.find({
      where: {
        serviceDate: Between(from as unknown as Date, to as unknown as Date),
      },
      order: { serviceDate: 'ASC' },
    })
    return this.toDomainList(entities)
  }

  async existsAnyForMonth(
    month: number,
    year: number,
    scheduleFunction: ScheduleFunction,
  ): Promise<boolean> {
    const [from, to] = this.monthRange(month, year)

    const count = await this.scheduleAssignments.count({
      where: {
        function: scheduleFunction,
        roundFridayDate: Between(
          from as unknown as Date,
          to as unknown as Date,
        ),
      },
    })
    return count > 0
  }

  async softDeleteAllForRoundMonth(month: number, year: number): Promise<void> {
    const [from, to] = this.monthRange(month, year)

    await this.scheduleAssignments.softDelete({
      roundFridayDate: Between(from as unknown as Date, to as unknown as Date),
    })
  }

  async listRoundsBefore(
    beforeDate: Date,
  ): Promise<
    { userId: string; roundFridayDate: Date; function: ScheduleFunction }[]
  > {
    // find() já filtra deleted_at IS NULL automaticamente pra entidades com
    // @DeleteDateColumn.
    const entities = await this.scheduleAssignments.find({
      where: {
        roundFridayDate: LessThan(
          toDateOnlyString(beforeDate) as unknown as Date,
        ),
      },
      select: ['userId', 'roundFridayDate', 'function'],
    })
    return entities.map((entity) => ({
      userId: entity.userId,
      roundFridayDate: fromDateOnlyString(entity.roundFridayDate),
      function: entity.function as ScheduleFunction,
    }))
  }

  async create(
    input: CreateScheduleAssignmentInput,
  ): Promise<ScheduleAssignment> {
    const entity = this.scheduleAssignments.create({
      serviceDate: toDateOnlyString(input.serviceDate) as unknown as Date,
      roundFridayDate: toDateOnlyString(
        input.roundFridayDate,
      ) as unknown as Date,
      function: input.function,
      userId: input.userId,
      source: input.source,
      createdById: input.createdById,
    })

    try {
      const saved = await this.scheduleAssignments.save(entity)
      const [domain] = await this.toDomainList([saved])
      return domain as ScheduleAssignment
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ScheduleAssignmentConflictError()
      }
      throw error
    }
  }

  async createMany(
    inputs: CreateScheduleAssignmentInput[],
  ): Promise<ScheduleAssignment[]> {
    return this.dataSource.transaction(async (manager) => {
      const entities = inputs.map((input) =>
        manager.create(ScheduleAssignmentEntity, {
          serviceDate: toDateOnlyString(input.serviceDate) as unknown as Date,
          roundFridayDate: toDateOnlyString(
            input.roundFridayDate,
          ) as unknown as Date,
          function: input.function,
          userId: input.userId,
          source: input.source,
          createdById: input.createdById,
        }),
      )

      try {
        const saved = await manager.save(ScheduleAssignmentEntity, entities)
        return this.toDomainList(saved)
      } catch (error) {
        if (isUniqueViolation(error)) {
          throw new ScheduleAssignmentConflictError()
        }
        throw error
      }
    })
  }

  async update(
    id: string,
    input: UpdateScheduleAssignmentInput,
  ): Promise<ScheduleAssignment> {
    const existing = await this.scheduleAssignments.findOne({ where: { id } })
    if (!existing) {
      throw new NotFoundError(`Escalação ${id} não encontrada`)
    }

    const patch: Partial<ScheduleAssignmentEntity> = {}
    if (input.serviceDate !== undefined) {
      const serviceDateString = toDateOnlyString(input.serviceDate)
      patch.serviceDate = serviceDateString as unknown as Date
      // Edição manual não é uma "rodada" gerada — roundFridayDate acompanha
      // a data editada, nunca fica preso ao valor original (ver
      // .claude/skills/escala-rodizio-mensal/SKILL.md).
      patch.roundFridayDate = serviceDateString as unknown as Date
    }
    if (input.function !== undefined) patch.function = input.function
    if (input.userId !== undefined) patch.userId = input.userId

    try {
      if (Object.keys(patch).length > 0) {
        await this.scheduleAssignments.update(id, patch)
      }
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ScheduleAssignmentConflictError()
      }
      throw error
    }

    const updated = await this.scheduleAssignments.findOneOrFail({
      where: { id },
    })
    const [domain] = await this.toDomainList([updated])
    return domain as ScheduleAssignment
  }

  async softDelete(id: string): Promise<void> {
    await this.scheduleAssignments.softDelete(id)
  }

  async softDeleteRound(
    roundFridayDate: Date,
    scheduleFunction: ScheduleFunction,
    userId: string,
  ): Promise<void> {
    await this.scheduleAssignments.softDelete({
      roundFridayDate: toDateOnlyString(roundFridayDate) as unknown as Date,
      function: scheduleFunction,
      userId,
    })
  }

  async findById(id: string): Promise<ScheduleAssignment | null> {
    const entity = await this.scheduleAssignments.findOne({ where: { id } })
    if (!entity) return null
    const [domain] = await this.toDomainList([entity])
    return domain ?? null
  }
}
