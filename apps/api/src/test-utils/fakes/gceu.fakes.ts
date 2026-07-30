import { randomUUID } from 'node:crypto'

import type { GceuLetter } from '../../modules/gceu/domain/entities/gceu-letter.entities'
import type {
  CreateGceuLetterInput,
  GceuLetterRepository,
  ListGceuLettersFilter,
  UpdateGceuLetterInput,
} from '../../modules/gceu/domain/repositories/gceu-letter.repository'
import type { GceuGroupSenderPort } from '../../modules/gceu/domain/services/gceu-group-sender.port'
import type {
  GceuRecipient,
  GceuRecipientDirectoryPort,
} from '../../modules/gceu/domain/services/gceu-recipient-directory.port'

/** Implementação em memória de GceuLetterRepository — usada só em testes de
 *  use case (mesmo padrão de FakeMinistryRepository/FakeDevotionalRepository,
 *  nunca Postgres/TypeORM real). */
export class FakeGceuLetterRepository implements GceuLetterRepository {
  private readonly letters = new Map<string, GceuLetter>()

  async create(input: CreateGceuLetterInput): Promise<GceuLetter> {
    const now = new Date()
    const letter: GceuLetter = {
      id: randomUUID(),
      ...input,
      createdAt: now,
      updatedAt: now,
    }
    this.letters.set(letter.id, letter)
    return letter
  }

  async update(id: string, input: UpdateGceuLetterInput): Promise<GceuLetter> {
    const existing = this.letters.get(id)
    if (!existing)
      throw new Error(`Carta ${id} não encontrada no fake repository`)

    const updated: GceuLetter = { ...existing, ...input, updatedAt: new Date() }
    this.letters.set(id, updated)
    return updated
  }

  async delete(id: string): Promise<void> {
    this.letters.delete(id)
  }

  async findById(id: string): Promise<GceuLetter | null> {
    return this.letters.get(id) ?? null
  }

  async list(filter: ListGceuLettersFilter): Promise<GceuLetter[]> {
    return [...this.letters.values()].filter((letter) =>
      filter.onlyActive ? letter.isActive : true,
    )
  }

  seed(letter: GceuLetter): void {
    this.letters.set(letter.id, letter)
  }
}

export class FakeGceuRecipientDirectory implements GceuRecipientDirectoryPort {
  private readonly recipients = new Map<string, GceuRecipient>()

  async listRecipients(): Promise<GceuRecipient[]> {
    return [...this.recipients.values()]
  }

  async findRecipientById(id: string): Promise<GceuRecipient | null> {
    return this.recipients.get(id) ?? null
  }

  seed(recipient: GceuRecipient): void {
    this.recipients.set(recipient.id, recipient)
  }
}

export class FakeGceuGroupSender implements GceuGroupSenderPort {
  sentMessages: {
    groupId: string
    body: string
    mediaUrl?: string | undefined
  }[] = []

  shouldFail = false

  async sendToGroup(
    groupId: string,
    body: string,
    mediaUrl?: string,
  ): Promise<void> {
    if (this.shouldFail) throw new Error('Falha simulada de envio ao grupo')
    this.sentMessages.push(
      mediaUrl !== undefined ? { groupId, body, mediaUrl } : { groupId, body },
    )
  }
}
