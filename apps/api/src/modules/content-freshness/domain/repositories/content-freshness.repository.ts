export interface ContentFreshnessRepository {
  /** MAX(updated_at) entre post publicado (status='published', deleted_at IS NULL). null se não há nenhum. */
  getLatestPublishedPostUpdatedAt(): Promise<Date | null>
  /** MAX(updated_at) entre TODAS as linhas de carousel_image (sem soft-delete nessa entidade). null se não há nenhuma linha. */
  getLatestCarouselImageUpdatedAt(): Promise<Date | null>
  /** MAX(updated_at) entre TODAS as linhas de featured_slide (sem soft-delete). null se não há nenhuma linha. */
  getLatestFeaturedSlideUpdatedAt(): Promise<Date | null>
  /** MAX(updated_at) entre TODAS as linhas de ministry (sem soft-delete). null se não há nenhuma linha. */
  getLatestMinistryUpdatedAt(): Promise<Date | null>
  /** MAX(updated_at) entre TODAS as linhas de devotional (sem soft-delete). null se não há nenhuma linha. */
  getLatestDevotionalUpdatedAt(): Promise<Date | null>
  /** MAX(updated_at) entre TODAS as linhas de gceu_letter (sem soft-delete). null se não há nenhuma linha. */
  getLatestGceuLetterUpdatedAt(): Promise<Date | null>
}
