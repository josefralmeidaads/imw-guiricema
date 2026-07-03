export interface ContentFreshnessRepository {
  /** MAX(updated_at) entre post publicado (status='published', deleted_at IS NULL). null se não há nenhum. */
  getLatestPublishedPostUpdatedAt(): Promise<Date | null>
  /** MAX(updated_at) entre TODAS as linhas de carousel_image (sem soft-delete nessa entidade). null se não há nenhuma linha. */
  getLatestCarouselImageUpdatedAt(): Promise<Date | null>
}
