/** Sem regra de cálculo — só interface de dados (mesmo racional de
 *  Ministry/FeaturedSlide em seus respectivos domain/entities). */
export interface Devotional {
  id: string
  verseReference: string
  verseText: string
  message: string
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}
