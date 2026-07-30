import type {
  GceuLetter,
  GceuLetterFileFormat,
} from '../entities/gceu-letter.entities'

export interface CreateGceuLetterInput {
  title: string
  fileUrl: string
  fileFormat: GceuLetterFileFormat
  isActive: boolean
}

export type UpdateGceuLetterInput = Partial<CreateGceuLetterInput>

export interface ListGceuLettersFilter {
  /** true = força isActive = true (uso público). false = lista tudo (uso admin). */
  onlyActive: boolean
}

export interface GceuLetterRepository {
  create(input: CreateGceuLetterInput): Promise<GceuLetter>
  update(id: string, input: UpdateGceuLetterInput): Promise<GceuLetter>
  /** Hard delete — mesmo racional de MinistryRepository/
   *  FeaturedSlideRepository/DevotionalRepository. */
  delete(id: string): Promise<void>
  findById(id: string): Promise<GceuLetter | null>
  list(filter: ListGceuLettersFilter): Promise<GceuLetter[]>
}
