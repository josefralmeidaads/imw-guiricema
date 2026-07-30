import { randomUUID } from 'node:crypto'

import type { Ministry } from '../../modules/ministries/domain/entities/ministry.entities'
import type {
  CreateMinistryInput,
  ListMinistriesFilter,
  MinistryRepository,
  UpdateMinistryInput,
} from '../../modules/ministries/domain/repositories/ministry.repository'

/**
 * Implementação em memória de MinistryRepository — usada só em testes de
 * use case (mesmo padrão de FakePostRepository, nunca Postgres/TypeORM
 * real).
 */
export class FakeMinistryRepository implements MinistryRepository {
  private readonly ministries = new Map<string, Ministry>()

  async create(input: CreateMinistryInput): Promise<Ministry> {
    const now = new Date()
    const ministry: Ministry = {
      id: randomUUID(),
      ...input,
      createdAt: now,
      updatedAt: now,
    }
    this.ministries.set(ministry.id, ministry)
    return ministry
  }

  async update(id: string, input: UpdateMinistryInput): Promise<Ministry> {
    const existing = this.ministries.get(id)
    if (!existing)
      throw new Error(`Ministério ${id} não encontrado no fake repository`)

    const updated: Ministry = { ...existing, ...input, updatedAt: new Date() }
    this.ministries.set(id, updated)
    return updated
  }

  async delete(id: string): Promise<void> {
    this.ministries.delete(id)
  }

  async findById(id: string): Promise<Ministry | null> {
    return this.ministries.get(id) ?? null
  }

  async findBySlug(slug: string): Promise<Ministry | null> {
    return [...this.ministries.values()].find((m) => m.slug === slug) ?? null
  }

  async findActiveBySlug(slug: string): Promise<Ministry | null> {
    const ministry = await this.findBySlug(slug)
    return ministry && ministry.isActive ? ministry : null
  }

  async list(filter: ListMinistriesFilter): Promise<Ministry[]> {
    return [...this.ministries.values()]
      .filter((m) => (filter.onlyActive ? m.isActive : true))
      .sort((a, b) => a.order - b.order)
  }

  seed(ministry: Ministry): void {
    this.ministries.set(ministry.id, ministry)
  }
}
