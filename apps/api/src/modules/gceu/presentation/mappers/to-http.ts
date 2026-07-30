import type { GceuLetter } from '../../domain/entities/gceu-letter.entities'

export function gceuLetterToHttp(letter: GceuLetter) {
  return {
    id: letter.id,
    title: letter.title,
    fileUrl: letter.fileUrl,
    fileFormat: letter.fileFormat,
    isActive: letter.isActive,
    createdAt: letter.createdAt,
    updatedAt: letter.updatedAt,
  }
}
