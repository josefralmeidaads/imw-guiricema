import type { Ministry, MinistryIcon } from '../entities/ministry.entities'

export interface CreateMinistryInput {
  slug: string
  name: string
  shortDescription: string
  longDescription: string
  coverImageUrl: string | null
  icon: MinistryIcon
  order: number
  isActive: boolean
}

export type UpdateMinistryInput = Partial<CreateMinistryInput>

export interface ListMinistriesFilter {
  /** true = força isActive = true, ordenado por `order` (uso público).
   *  false = lista tudo, mesma ordenação (uso admin). */
  onlyActive: boolean
}

export interface MinistryRepository {
  create(input: CreateMinistryInput): Promise<Ministry>
  update(id: string, input: UpdateMinistryInput): Promise<Ministry>
  /** Hard delete — mesmo racional de CarouselImageRepository.delete (sem
   *  @DeleteDateColumn na entidade): o toggle `isActive` é o mecanismo de
   *  "remover da exibição sem apagar". */
  delete(id: string): Promise<void>
  findById(id: string): Promise<Ministry | null>
  findBySlug(slug: string): Promise<Ministry | null>
  /** Filtra isActive=true na própria query — usado pela rota pública de
   *  detalhe, nunca vaza um ministério desativado (mesmo padrão de
   *  PostRepository.findPublishedById). */
  findActiveBySlug(slug: string): Promise<Ministry | null>
  list(filter: ListMinistriesFilter): Promise<Ministry[]>
}
