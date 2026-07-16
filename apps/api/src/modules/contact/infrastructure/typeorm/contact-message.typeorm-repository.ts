import type { DataSource, Repository } from 'typeorm'

import { ContactMessageEntity } from '../../../../database/entities/contact-message.entity'
import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type {
  ContactMessage,
  ContactMessageStatus,
} from '../../domain/entities/contact.entities'
import type {
  ContactMessageRepository,
  CreateContactMessageInput,
} from '../../domain/repositories/contact.repository'
import { toDomainContactMessage } from './mappers'

/**
 * Única implementação deste módulo autorizada a importar TypeORM/DataSource
 * (ver apps/api/CLAUDE.md). Controllers e use cases dependem só de
 * ContactMessageRepository.
 */
export class ContactMessageTypeOrmRepository implements ContactMessageRepository {
  private readonly messages: Repository<ContactMessageEntity>

  constructor(private readonly dataSource: DataSource) {
    this.messages = dataSource.getRepository(ContactMessageEntity)
  }

  async create(input: CreateContactMessageInput): Promise<ContactMessage> {
    // Sempre nasce 'new' — nunca aceita status do input
    // (CreateContactMessageInput nem tem esse campo, ver
    // domain/repositories/contact.repository.ts).
    const entity = this.messages.create({
      name: input.name,
      email: input.email,
      message: input.message,
      status: 'new',
      readAt: null,
      readBy: null,
    })
    const saved = await this.messages.save(entity)
    return toDomainContactMessage(saved)
  }

  async list(): Promise<ContactMessage[]> {
    const entities = await this.messages.find({
      order: { createdAt: 'DESC' },
    })
    return entities.map(toDomainContactMessage)
  }

  async findById(id: string): Promise<ContactMessage | null> {
    const entity = await this.messages.findOne({ where: { id } })
    return entity ? toDomainContactMessage(entity) : null
  }

  async markRead(
    id: string,
    status: ContactMessageStatus,
    readBy: string,
  ): Promise<ContactMessage> {
    const existing = await this.messages.findOne({ where: { id } })
    if (!existing) {
      throw new NotFoundError(`Mensagem de contato ${id} não encontrada`)
    }

    await this.messages.update(id, {
      status,
      readAt: new Date(),
      readBy,
    })
    const updated = await this.messages.findOneOrFail({ where: { id } })
    return toDomainContactMessage(updated)
  }
}
