import { DataSource, Repository } from 'typeorm'

import { AgendaApprovedSenderEntity } from '../../../../database/entities/agenda-approved-sender.entity'
import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { AgendaApprovedSender } from '../../domain/entities/agenda-ia.entities'
import type {
  AgendaApprovedSenderRepository,
  CreateAgendaApprovedSenderInput,
  UpdateAgendaApprovedSenderInput,
} from '../../domain/repositories/agenda-ia.repository'
import { toDomainAgendaApprovedSender } from './mappers'

export class AgendaApprovedSenderTypeOrmRepository implements AgendaApprovedSenderRepository {
  private readonly senders: Repository<AgendaApprovedSenderEntity>

  constructor(private readonly dataSource: DataSource) {
    this.senders = dataSource.getRepository(AgendaApprovedSenderEntity)
  }

  async create(
    input: CreateAgendaApprovedSenderInput,
  ): Promise<AgendaApprovedSender> {
    const entity = this.senders.create(input)
    const saved = await this.senders.save(entity)
    return toDomainAgendaApprovedSender(saved)
  }

  async update(
    id: string,
    input: UpdateAgendaApprovedSenderInput,
  ): Promise<AgendaApprovedSender> {
    const existing = await this.senders.findOne({ where: { id } })
    if (!existing) {
      throw new NotFoundError(`Remetente autorizado ${id} não encontrado`)
    }

    await this.senders.update(id, input)
    const updated = await this.senders.findOneOrFail({ where: { id } })
    return toDomainAgendaApprovedSender(updated)
  }

  async delete(id: string): Promise<void> {
    await this.senders.delete(id)
  }

  async findById(id: string): Promise<AgendaApprovedSender | null> {
    const entity = await this.senders.findOne({ where: { id } })
    return entity ? toDomainAgendaApprovedSender(entity) : null
  }

  async findActiveByPhone(phone: string): Promise<AgendaApprovedSender | null> {
    const entity = await this.senders.findOne({
      where: { phone, isActive: true },
    })
    return entity ? toDomainAgendaApprovedSender(entity) : null
  }

  async list(): Promise<AgendaApprovedSender[]> {
    const entities = await this.senders.find({ order: { label: 'ASC' } })
    return entities.map(toDomainAgendaApprovedSender)
  }
}
