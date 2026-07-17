import { randomUUID } from 'node:crypto'

import type {
  LouvorScheduleAssignment,
  LouvorScheduleFunction,
} from '../../modules/escalacoes/domain/entities/louvor.entities'
import { LouvorAssignmentConflictError } from '../../modules/escalacoes/domain/errors/louvor-assignment-conflict.error'
import type {
  LouvorCapabilityEntry,
  LouvorPersonCapabilityRepository,
} from '../../modules/escalacoes/domain/repositories/louvor-person-capability.repository'
import type {
  CreateLouvorScheduleAssignmentInput,
  LouvorScheduleAssignmentRepository,
  UpdateLouvorScheduleAssignmentInput,
} from '../../modules/escalacoes/domain/repositories/louvor-schedule-assignment.repository'
import type {
  ActiveLouvorMember,
  LouvorUserDirectoryPort,
} from '../../modules/escalacoes/domain/services/louvor-user-directory.port'
import type { UserContact } from '../../modules/escalacoes/domain/services/user-directory.port'

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function buildAssignment(
  id: string,
  input: CreateLouvorScheduleAssignmentInput,
  userName: string,
  createdAt: Date,
): LouvorScheduleAssignment {
  return {
    id,
    serviceDate: input.serviceDate,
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

/** Fake em memoria de LouvorScheduleAssignmentRepository -- simula a
 *  constraint unica (service_date, function) sem depender de Postgres. */
export class FakeLouvorScheduleAssignmentRepository implements LouvorScheduleAssignmentRepository {
  private readonly assignments = new Map<string, LouvorScheduleAssignment>()
  private readonly userNames = new Map<string, string>()

  seedUserName(userId: string, name: string): void {
    this.userNames.set(userId, name)
  }

  private assertNoConflict(
    serviceDate: Date,
    fn: LouvorScheduleFunction,
    ignoreId?: string,
  ): void {
    const conflict = [...this.assignments.values()].some(
      (a) =>
        a.id !== ignoreId &&
        !a.deletedAt &&
        isoDate(a.serviceDate) === isoDate(serviceDate) &&
        a.function === fn,
    )
    if (conflict) throw new LouvorAssignmentConflictError()
  }

  async listByMonth(
    month: number,
    year: number,
  ): Promise<LouvorScheduleAssignment[]> {
    return [...this.assignments.values()]
      .filter(
        (a) =>
          !a.deletedAt &&
          a.serviceDate.getUTCMonth() + 1 === month &&
          a.serviceDate.getUTCFullYear() === year,
      )
      .sort((a, b) => a.serviceDate.getTime() - b.serviceDate.getTime())
  }

  async existsAnyForMonth(month: number, year: number): Promise<boolean> {
    return [...this.assignments.values()].some(
      (a) =>
        !a.deletedAt &&
        a.serviceDate.getUTCMonth() + 1 === month &&
        a.serviceDate.getUTCFullYear() === year,
    )
  }

  async listAppearancesBefore(
    beforeDate: Date,
  ): Promise<
    { userId: string; serviceDate: Date; function: LouvorScheduleFunction }[]
  > {
    return [...this.assignments.values()]
      .filter((a) => !a.deletedAt && a.serviceDate < beforeDate)
      .map((a) => ({
        userId: a.userId,
        serviceDate: a.serviceDate,
        function: a.function,
      }))
  }

  async create(
    input: CreateLouvorScheduleAssignmentInput,
  ): Promise<LouvorScheduleAssignment> {
    this.assertNoConflict(input.serviceDate, input.function)
    const assignment = buildAssignment(
      randomUUID(),
      input,
      this.userNames.get(input.userId) ?? '-',
      new Date(),
    )
    this.assignments.set(assignment.id, assignment)
    return assignment
  }

  async createMany(
    inputs: CreateLouvorScheduleAssignmentInput[],
  ): Promise<LouvorScheduleAssignment[]> {
    for (const input of inputs) {
      this.assertNoConflict(input.serviceDate, input.function)
    }
    return Promise.all(inputs.map((input) => this.create(input)))
  }

  async update(
    id: string,
    input: UpdateLouvorScheduleAssignmentInput,
  ): Promise<LouvorScheduleAssignment> {
    const existing = this.assignments.get(id)
    if (!existing) {
      throw new Error(`LouvorScheduleAssignment ${id} nao encontrado no fake`)
    }

    const serviceDate = input.serviceDate ?? existing.serviceDate
    if (input.serviceDate !== undefined || input.function !== undefined) {
      this.assertNoConflict(
        serviceDate,
        input.function ?? existing.function,
        id,
      )
    }

    const updated: LouvorScheduleAssignment = {
      ...existing,
      serviceDate,
      function: input.function ?? existing.function,
      userId: input.userId ?? existing.userId,
      userName:
        input.userId !== undefined
          ? (this.userNames.get(input.userId) ?? '-')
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

  async softDeleteAllForMonth(month: number, year: number): Promise<void> {
    for (const [id, a] of this.assignments) {
      if (
        !a.deletedAt &&
        a.serviceDate.getUTCMonth() + 1 === month &&
        a.serviceDate.getUTCFullYear() === year
      ) {
        this.assignments.set(id, { ...a, deletedAt: new Date() })
      }
    }
  }

  async findById(id: string): Promise<LouvorScheduleAssignment | null> {
    const found = this.assignments.get(id)
    if (!found || found.deletedAt) return null
    return found
  }

  seed(assignment: LouvorScheduleAssignment): void {
    this.assignments.set(assignment.id, assignment)
    this.userNames.set(assignment.userId, assignment.userName)
  }
}

/** Fake em memoria de LouvorUserDirectoryPort. */
export class FakeLouvorUserDirectoryPort implements LouvorUserDirectoryPort {
  private pool: ActiveLouvorMember[] = []
  private readonly contacts = new Map<string, UserContact>()
  private readonly removedIds = new Set<string>()

  async listActiveLouvorMembers(): Promise<ActiveLouvorMember[]> {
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

  seed(pool: ActiveLouvorMember[]): void {
    this.pool = pool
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

/** Fake em memoria de LouvorPersonCapabilityRepository. */
export class FakeLouvorPersonCapabilityRepository implements LouvorPersonCapabilityRepository {
  private readonly capabilities = new Map<string, LouvorCapabilityEntry>()

  async listAll(): Promise<LouvorCapabilityEntry[]> {
    return [...this.capabilities.values()]
  }

  async upsertMany(entries: LouvorCapabilityEntry[]): Promise<void> {
    for (const entry of entries) {
      this.capabilities.set(entry.userId, entry)
    }
  }
}
