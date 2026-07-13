import { randomUUID } from 'node:crypto'

import type {
  ScheduleAssignment,
  ScheduleFunction,
} from '../../modules/escalacoes/domain/entities/escalacoes.entities'
import { ScheduleAssignmentConflictError } from '../../modules/escalacoes/domain/errors/schedule-assignment-conflict.error'
import type {
  CreateScheduleAssignmentInput,
  ScheduleAssignmentRepository,
  UpdateScheduleAssignmentInput,
} from '../../modules/escalacoes/domain/repositories/schedule-assignment.repository'
import type {
  ScheduleCapabilityEntry,
  SchedulePersonCapabilityRepository,
} from '../../modules/escalacoes/domain/repositories/schedule-person-capability.repository'
import type {
  FileStoragePort,
  StoredFile,
} from '../../modules/escalacoes/domain/services/file-storage.port'
import type {
  RenderFullSchedulePdfInput,
  RenderSchedulePdfInput,
  SchedulePdfRendererPort,
} from '../../modules/escalacoes/domain/services/schedule-pdf-renderer.port'
import type {
  ActiveUserMusic,
  UserContact,
  UserDirectoryPort,
} from '../../modules/escalacoes/domain/services/user-directory.port'

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function buildScheduleAssignment(
  id: string,
  input: CreateScheduleAssignmentInput,
  userName: string,
  createdAt: Date,
): ScheduleAssignment {
  return {
    id,
    serviceDate: input.serviceDate,
    roundFridayDate: input.roundFridayDate,
    function: input.function,
    userId: input.userId,
    userName,
    source: input.source,
    createdById: input.createdById,
    deletedAt: null,
    createdAt,
    updatedAt: createdAt,
  }
}

/**
 * Fake em memória de ScheduleAssignmentRepository — simula a constraint
 * única `(service_date, function)` (ver
 * ScheduleAssignmentTypeOrmRepository e
 * database/migrations/1700000000007-CreateScheduleAssignmentTable.ts)
 * lançando ScheduleAssignmentConflictError em `create`/`createMany`, sem
 * depender de Postgres real em teste.
 */
export class FakeScheduleAssignmentRepository implements ScheduleAssignmentRepository {
  private readonly assignments = new Map<string, ScheduleAssignment>()
  /** userId -> nome, usado só pra resolver `userName` nos fakes (ver
   *  FakeUserDirectoryPort.seed). */
  private readonly userNames = new Map<string, string>()

  seedUserName(userId: string, name: string): void {
    this.userNames.set(userId, name)
  }

  private assertNoConflict(
    serviceDate: Date,
    scheduleFunction: ScheduleFunction,
    ignoreId?: string,
  ): void {
    const conflict = [...this.assignments.values()].some(
      (assignment) =>
        assignment.id !== ignoreId &&
        !assignment.deletedAt &&
        isoDate(assignment.serviceDate) === isoDate(serviceDate) &&
        assignment.function === scheduleFunction,
    )
    if (conflict) throw new ScheduleAssignmentConflictError()
  }

  async listByMonth(
    month: number,
    year: number,
  ): Promise<ScheduleAssignment[]> {
    return [...this.assignments.values()]
      .filter(
        (assignment) =>
          !assignment.deletedAt &&
          assignment.serviceDate.getUTCMonth() + 1 === month &&
          assignment.serviceDate.getUTCFullYear() === year,
      )
      .sort((a, b) => a.serviceDate.getTime() - b.serviceDate.getTime())
  }

  async existsAnyForMonth(
    month: number,
    year: number,
    scheduleFunction: ScheduleFunction,
  ): Promise<boolean> {
    return [...this.assignments.values()].some(
      (assignment) =>
        !assignment.deletedAt &&
        assignment.function === scheduleFunction &&
        assignment.roundFridayDate.getUTCMonth() + 1 === month &&
        assignment.roundFridayDate.getUTCFullYear() === year,
    )
  }

  async listRoundsBefore(
    beforeDate: Date,
  ): Promise<
    { userId: string; roundFridayDate: Date; function: ScheduleFunction }[]
  > {
    return [...this.assignments.values()]
      .filter(
        (assignment) =>
          !assignment.deletedAt && assignment.roundFridayDate < beforeDate,
      )
      .map((assignment) => ({
        userId: assignment.userId,
        roundFridayDate: assignment.roundFridayDate,
        function: assignment.function,
      }))
  }

  async create(
    input: CreateScheduleAssignmentInput,
  ): Promise<ScheduleAssignment> {
    this.assertNoConflict(input.serviceDate, input.function)
    const assignment = buildScheduleAssignment(
      randomUUID(),
      input,
      this.userNames.get(input.userId) ?? '—',
      new Date(),
    )
    this.assignments.set(assignment.id, assignment)
    return assignment
  }

  async createMany(
    inputs: CreateScheduleAssignmentInput[],
  ): Promise<ScheduleAssignment[]> {
    for (const input of inputs) {
      this.assertNoConflict(input.serviceDate, input.function)
    }
    return Promise.all(inputs.map((input) => this.create(input)))
  }

  async update(
    id: string,
    input: UpdateScheduleAssignmentInput,
  ): Promise<ScheduleAssignment> {
    const existing = this.assignments.get(id)
    if (!existing)
      throw new Error(
        `ScheduleAssignment ${id} nao encontrado no fake repository`,
      )

    const serviceDate = input.serviceDate ?? existing.serviceDate
    if (input.serviceDate !== undefined || input.function !== undefined) {
      this.assertNoConflict(
        serviceDate,
        input.function ?? existing.function,
        id,
      )
    }

    const updated: ScheduleAssignment = {
      ...existing,
      serviceDate,
      roundFridayDate:
        input.serviceDate !== undefined
          ? serviceDate
          : existing.roundFridayDate,
      function: input.function ?? existing.function,
      userId: input.userId ?? existing.userId,
      userName:
        input.userId !== undefined
          ? (this.userNames.get(input.userId) ?? '—')
          : existing.userName,
      updatedAt: new Date(),
    }
    this.assignments.set(id, updated)
    return updated
  }

  async softDelete(id: string): Promise<void> {
    const existing = this.assignments.get(id)
    if (existing) {
      this.assignments.set(id, { ...existing, deletedAt: new Date() })
    }
  }

  async softDeleteRound(
    roundFridayDate: Date,
    scheduleFunction: ScheduleFunction,
    userId: string,
  ): Promise<void> {
    for (const [id, assignment] of this.assignments) {
      if (
        !assignment.deletedAt &&
        isoDate(assignment.roundFridayDate) === isoDate(roundFridayDate) &&
        assignment.function === scheduleFunction &&
        assignment.userId === userId
      ) {
        this.assignments.set(id, { ...assignment, deletedAt: new Date() })
      }
    }
  }

  async softDeleteAllForRoundMonth(month: number, year: number): Promise<void> {
    for (const [id, assignment] of this.assignments) {
      if (
        !assignment.deletedAt &&
        assignment.roundFridayDate.getUTCMonth() + 1 === month &&
        assignment.roundFridayDate.getUTCFullYear() === year
      ) {
        this.assignments.set(id, { ...assignment, deletedAt: new Date() })
      }
    }
  }

  async findById(id: string): Promise<ScheduleAssignment | null> {
    // Espelha o comportamento padrão do TypeORM pra entidades com
    // @DeleteDateColumn: find/findOne filtram `deleted_at IS NULL`
    // automaticamente (sem `withDeleted: true`) — ScheduleAssignmentTypeOrmRepository.findById
    // não passa essa flag, então uma linha já soft-deletada (por exemplo,
    // pela linha irmã da mesma rodada já ter cascatea do via softDeleteRound)
    // também "some" aqui, exatamente como em produção. Ver
    // DeleteScheduleAssignmentUseCase, que depende disso pra idempotência.
    const found = this.assignments.get(id)
    if (!found || found.deletedAt) return null
    return found
  }

  seed(assignment: ScheduleAssignment): void {
    this.assignments.set(assignment.id, assignment)
    this.userNames.set(assignment.userId, assignment.userName)
  }
}

/** Fake em memória de UserDirectoryPort — nunca fala com Postgres real. */
export class FakeUserDirectoryPort implements UserDirectoryPort {
  private pool: ActiveUserMusic[] = []
  private readonly contacts = new Map<string, UserContact>()
  private readonly removedIds = new Set<string>()

  async listActiveUserMusic(): Promise<ActiveUserMusic[]> {
    return this.pool
  }

  async findContactsByIds(userIds: string[]): Promise<UserContact[]> {
    return userIds
      .map((id) => this.contacts.get(id))
      .filter((contact): contact is UserContact => contact !== undefined)
  }

  async findRemovedUserIds(userIds: string[]): Promise<Set<string>> {
    return new Set(userIds.filter((id) => this.removedIds.has(id)))
  }

  seedRemoved(userId: string): void {
    this.removedIds.add(userId)
  }

  seed(pool: ActiveUserMusic[]): void {
    this.pool = pool
    // Pool seedado sem contato explícito ganha um contato "vazio" (sem
    // phone/gender) — assim NotifyScheduleWhatsAppUseCase encontra a pessoa
    // (pula por falta de phone/gender, não por "não encontrada").
    for (const person of pool) {
      if (!this.contacts.has(person.id)) {
        this.contacts.set(person.id, {
          id: person.id,
          name: person.name,
          phone: null,
          gender: null,
        })
      }
    }
  }

  seedContacts(contacts: UserContact[]): void {
    for (const contact of contacts) {
      this.contacts.set(contact.id, contact)
    }
  }
}

/** Fake em memória de SchedulePersonCapabilityRepository. */
export class FakeSchedulePersonCapabilityRepository implements SchedulePersonCapabilityRepository {
  private readonly capabilities = new Map<string, ScheduleCapabilityEntry>()

  async listAll(): Promise<ScheduleCapabilityEntry[]> {
    return [...this.capabilities.values()]
  }

  async upsertMany(entries: ScheduleCapabilityEntry[]): Promise<void> {
    for (const entry of entries) {
      this.capabilities.set(entry.userId, entry)
    }
  }
}

/** Fake em memória de SchedulePdfRendererPort — devolve um Buffer qualquer,
 *  nunca renderiza PDF de verdade (ver NotifyScheduleWhatsAppUseCase). */
export class FakeSchedulePdfRenderer implements SchedulePdfRendererPort {
  readonly rendered: RenderSchedulePdfInput[] = []
  readonly renderedFull: RenderFullSchedulePdfInput[] = []

  async render(input: RenderSchedulePdfInput): Promise<Buffer> {
    this.rendered.push(input)
    return Buffer.from(`fake-pdf:${input.personName}`)
  }

  async renderFull(input: RenderFullSchedulePdfInput): Promise<Buffer> {
    this.renderedFull.push(input)
    return Buffer.from(`fake-pdf-full:${input.monthLabel}:${input.rows.length}`)
  }
}

/** Fake em memória de FileStoragePort — nunca grava em disco de verdade. */
export class FakeFileStoragePort implements FileStoragePort {
  readonly stored: { buffer: Buffer; extension: string }[] = []

  async store(buffer: Buffer, extension: string): Promise<StoredFile> {
    this.stored.push({ buffer, extension })
    return { url: `/uploads/escalas/fake-${this.stored.length}${extension}` }
  }
}
