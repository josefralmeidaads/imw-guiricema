import type { Devotional } from '../../domain/entities/devotional.entities'

export function devotionalToHttp(devotional: Devotional) {
  return {
    id: devotional.id,
    verseReference: devotional.verseReference,
    verseText: devotional.verseText,
    message: devotional.message,
    isActive: devotional.isActive,
    createdAt: devotional.createdAt,
    updatedAt: devotional.updatedAt,
  }
}
