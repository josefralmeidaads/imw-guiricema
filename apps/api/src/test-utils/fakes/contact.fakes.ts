import { randomUUID } from 'node:crypto'

import type { ContactMessage } from '../../modules/contact/domain/entities/contact.entities'
import type {
  ContactMessageRepository,
  CreateContactMessageInput,
} from '../../modules/contact/domain/repositories/contact.repository'
import type { VisitRequestLogEntry } from '../../modules/contact/domain/services/visit-request-log.port'

export class FakeContactMessageRepository implements ContactMessageRepository {
  private readonly messages = new Map<string, ContactMessage>()

  async create(input: CreateContactMessageInput): Promise<ContactMessage> {
    const message: ContactMessage = {
      id: randomUUID(),
      name: input.name,
      email: input.email,
      message: input.message,
      status: 'new',
      readAt: null,
      readBy: null,
      createdAt: new Date(),
    }
    this.messages.set(message.id, message)
    return message
  }

  async list(): Promise<ContactMessage[]> {
    return [...this.messages.values()].sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
    )
  }

  async findById(id: string): Promise<ContactMessage | null> {
    return this.messages.get(id) ?? null
  }

  async markRead(
    id: string,
    status: ContactMessage['status'],
    readBy: string,
  ): Promise<ContactMessage> {
    const existing = this.messages.get(id)
    if (!existing)
      throw new Error(`ContactMessage ${id} não encontrado no fake repository`)

    const updated: ContactMessage = {
      ...existing,
      status,
      readAt: new Date(),
      readBy,
    }
    this.messages.set(id, updated)
    return updated
  }
}

/**
 * Fake de VisitRequestLogPort — guarda as entradas em memória pra asserção
 * nos testes. `setNextError` simula falha do Redis (ver
 * CreateContactMessageUseCase, best-effort igual ao e-mail).
 */
export class FakeVisitRequestLogPort {
  readonly recorded: VisitRequestLogEntry[] = []
  private nextError: Error | null = null

  async record(entry: VisitRequestLogEntry): Promise<void> {
    if (this.nextError) {
      const error = this.nextError
      this.nextError = null
      throw error
    }
    this.recorded.push(entry)
  }

  setNextError(message: string): void {
    this.nextError = new Error(message)
  }
}
