import { Between, DataSource, In, Repository } from 'typeorm'

import { ServiceExpenseEntity } from '../../../../database/entities/service-expense.entity'
import { TitheEntryEntity } from '../../../../database/entities/tithe-entry.entity'
import { WorshipServiceEntity } from '../../../../database/entities/worship-service.entity'
import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { WorshipService } from '../../domain/entities/financeiro.entities'
import type {
  CreateWorshipServiceInput,
  WorshipServiceRepository,
} from '../../domain/repositories/financeiro.repository'
import { Money } from '../../domain/value-objects/money.vo'
import { toDateOnlyString } from './date-only'
import { toDomainWorshipService } from './mappers'

function groupByWorshipServiceId<T extends { worshipServiceId: string }>(
  rows: T[],
): Map<string, T[]> {
  const grouped = new Map<string, T[]>()
  for (const row of rows) {
    const bucket = grouped.get(row.worshipServiceId)
    if (bucket) {
      bucket.push(row)
    } else {
      grouped.set(row.worshipServiceId, [row])
    }
  }
  return grouped
}

/**
 * Única implementação deste módulo autorizada a importar TypeORM/DataSource
 * (ver apps/api/CLAUDE.md e apps/api/src/modules/financeiro/CLAUDE.md).
 * Controllers e use cases dependem só de WorshipServiceRepository.
 */
export class WorshipServiceTypeOrmRepository implements WorshipServiceRepository {
  private readonly worshipServices: Repository<WorshipServiceEntity>
  private readonly titheEntries: Repository<TitheEntryEntity>
  private readonly serviceExpenses: Repository<ServiceExpenseEntity>

  constructor(private readonly dataSource: DataSource) {
    this.worshipServices = dataSource.getRepository(WorshipServiceEntity)
    this.titheEntries = dataSource.getRepository(TitheEntryEntity)
    this.serviceExpenses = dataSource.getRepository(ServiceExpenseEntity)
  }

  async create(input: CreateWorshipServiceInput): Promise<WorshipService> {
    return this.dataSource.transaction(async (manager) => {
      const serviceEntity = manager.create(WorshipServiceEntity, {
        // `as unknown as Date` — grava a string `YYYY-MM-DD` diretamente na
        // coluna `date` (ver toDateOnlyString), nunca o objeto `Date` cru,
        // que o driver `pg` serializaria usando o horário local do processo.
        serviceDate: toDateOnlyString(input.serviceDate) as unknown as Date,
        offeringsCultoCents: Money.fromReais(input.offeringsCulto).toCents(),
        offeringsSpecialCents: Money.fromReais(
          input.offeringsSpecial,
        ).toCents(),
        offeringsConstructionCents: Money.fromReais(
          input.offeringsConstruction,
        ).toCents(),
        offeringsMissionsCents: Money.fromReais(
          input.offeringsMissions,
        ).toCents(),
        offeringsOtherCents: Money.fromReais(input.offeringsOther).toCents(),
        importJobId: input.importJobId,
        createdById: input.createdById,
      })
      const savedService = await manager.save(
        WorshipServiceEntity,
        serviceEntity,
      )

      const titheEntities = input.tithes.map((tithe) =>
        manager.create(TitheEntryEntity, {
          worshipServiceId: savedService.id,
          donorName: tithe.donorName,
          rol: tithe.rol,
          amountCents: Money.fromReais(tithe.amount).toCents(),
        }),
      )
      const expenseEntities = input.expenses.map((expense) =>
        manager.create(ServiceExpenseEntity, {
          worshipServiceId: savedService.id,
          description: expense.description,
          expenseDate: toDateOnlyString(expense.expenseDate) as unknown as Date,
          amountCents: Money.fromReais(expense.amount).toCents(),
        }),
      )

      const [savedTithes, savedExpenses] = await Promise.all([
        titheEntities.length
          ? manager.save(TitheEntryEntity, titheEntities)
          : Promise.resolve<TitheEntryEntity[]>([]),
        expenseEntities.length
          ? manager.save(ServiceExpenseEntity, expenseEntities)
          : Promise.resolve<ServiceExpenseEntity[]>([]),
      ])

      return toDomainWorshipService(savedService, savedTithes, savedExpenses)
    })
  }

  async update(
    id: string,
    input: Partial<CreateWorshipServiceInput>,
  ): Promise<WorshipService> {
    return this.dataSource.transaction(async (manager) => {
      const existing = await manager.findOne(WorshipServiceEntity, {
        where: { id },
      })
      if (!existing) {
        throw new NotFoundError(`WorshipService ${id} não encontrado`)
      }

      const patch: Partial<WorshipServiceEntity> = {}
      if (input.serviceDate !== undefined)
        patch.serviceDate = toDateOnlyString(
          input.serviceDate,
        ) as unknown as Date
      if (input.offeringsCulto !== undefined)
        patch.offeringsCultoCents = Money.fromReais(
          input.offeringsCulto,
        ).toCents()
      if (input.offeringsSpecial !== undefined)
        patch.offeringsSpecialCents = Money.fromReais(
          input.offeringsSpecial,
        ).toCents()
      if (input.offeringsConstruction !== undefined)
        patch.offeringsConstructionCents = Money.fromReais(
          input.offeringsConstruction,
        ).toCents()
      if (input.offeringsMissions !== undefined)
        patch.offeringsMissionsCents = Money.fromReais(
          input.offeringsMissions,
        ).toCents()
      if (input.offeringsOther !== undefined)
        patch.offeringsOtherCents = Money.fromReais(
          input.offeringsOther,
        ).toCents()
      if (input.importJobId !== undefined) patch.importJobId = input.importJobId
      if (input.createdById !== undefined) patch.createdById = input.createdById

      if (Object.keys(patch).length > 0) {
        await manager.update(WorshipServiceEntity, id, patch)
      }

      if (input.tithes !== undefined) {
        await manager.delete(TitheEntryEntity, { worshipServiceId: id })
        if (input.tithes.length) {
          await manager.save(
            TitheEntryEntity,
            input.tithes.map((tithe) =>
              manager.create(TitheEntryEntity, {
                worshipServiceId: id,
                donorName: tithe.donorName,
                rol: tithe.rol,
                amountCents: Money.fromReais(tithe.amount).toCents(),
              }),
            ),
          )
        }
      }

      if (input.expenses !== undefined) {
        await manager.delete(ServiceExpenseEntity, { worshipServiceId: id })
        if (input.expenses.length) {
          await manager.save(
            ServiceExpenseEntity,
            input.expenses.map((expense) =>
              manager.create(ServiceExpenseEntity, {
                worshipServiceId: id,
                description: expense.description,
                expenseDate: toDateOnlyString(
                  expense.expenseDate,
                ) as unknown as Date,
                amountCents: Money.fromReais(expense.amount).toCents(),
              }),
            ),
          )
        }
      }

      const [updatedService, tithes, expenses] = await Promise.all([
        manager.findOneOrFail(WorshipServiceEntity, { where: { id } }),
        manager.find(TitheEntryEntity, { where: { worshipServiceId: id } }),
        manager.find(ServiceExpenseEntity, { where: { worshipServiceId: id } }),
      ])

      return toDomainWorshipService(updatedService, tithes, expenses)
    })
  }

  async softDelete(id: string): Promise<void> {
    await this.worshipServices.softDelete(id)
  }

  async findById(id: string): Promise<WorshipService | null> {
    const entity = await this.worshipServices.findOne({ where: { id } })
    if (!entity) return null

    const [tithes, expenses] = await Promise.all([
      this.titheEntries.find({ where: { worshipServiceId: id } }),
      this.serviceExpenses.find({ where: { worshipServiceId: id } }),
    ])

    return toDomainWorshipService(entity, tithes, expenses)
  }

  async findByMonth(month: number, year: number): Promise<WorshipService[]> {
    const from = new Date(Date.UTC(year, month - 1, 1))
    const to = new Date(Date.UTC(year, month, 0))
    return this.findByDateRange(from, to)
  }

  async findByDateRange(from: Date, to: Date): Promise<WorshipService[]> {
    const entities = await this.worshipServices.find({
      // Strings `YYYY-MM-DD`, não `Date` cru — mesma razão de toDateOnlyString
      // acima: evita o driver `pg` deslocar os limites do intervalo pelo
      // timezone local do processo.
      where: {
        serviceDate: Between(
          toDateOnlyString(from) as unknown as Date,
          toDateOnlyString(to) as unknown as Date,
        ),
      },
      order: { serviceDate: 'ASC' },
    })
    if (entities.length === 0) return []

    const ids = entities.map((entity) => entity.id)
    const [tithes, expenses] = await Promise.all([
      this.titheEntries.find({ where: { worshipServiceId: In(ids) } }),
      this.serviceExpenses.find({ where: { worshipServiceId: In(ids) } }),
    ])

    const tithesByService = groupByWorshipServiceId(tithes)
    const expensesByService = groupByWorshipServiceId(expenses)

    return entities.map((entity) =>
      toDomainWorshipService(
        entity,
        tithesByService.get(entity.id) ?? [],
        expensesByService.get(entity.id) ?? [],
      ),
    )
  }
}
