export type GceuLetterFileFormat = 'word' | 'pdf'

/** Sem regra de cálculo — só interface de dados (mesmo racional de
 *  Ministry/FeaturedSlide/Devotional em seus domain/entities). */
export interface GceuLetter {
  id: string
  title: string
  fileUrl: string
  fileFormat: GceuLetterFileFormat
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}
