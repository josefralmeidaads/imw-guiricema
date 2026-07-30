import type { Devotional } from '../entities/devotional.entities'

export interface CreateDevotionalInput {
  verseReference: string
  verseText: string
  message: string
  isActive: boolean
}

export type UpdateDevotionalInput = Partial<CreateDevotionalInput>

export interface ListDevotionalsFilter {
  /** true = força isActive = true (uso público, embora o único consumidor
   *  público hoje seja findRandomActive). false = lista tudo (uso admin). */
  onlyActive: boolean
}

export interface DevotionalRepository {
  create(input: CreateDevotionalInput): Promise<Devotional>
  update(id: string, input: UpdateDevotionalInput): Promise<Devotional>
  /** Hard delete — mesmo racional de MinistryRepository/
   *  FeaturedSlideRepository (sem @DeleteDateColumn na entidade). */
  delete(id: string): Promise<void>
  findById(id: string): Promise<Devotional | null>
  list(filter: ListDevotionalsFilter): Promise<Devotional[]>
  /** Escolhe um devocional ativo aleatório — `ORDER BY RANDOM() LIMIT 1`
   *  no Postgres. `null` se não houver nenhum ativo. */
  findRandomActive(): Promise<Devotional | null>
}
