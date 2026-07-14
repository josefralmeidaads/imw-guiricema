/**
 * Port próprio do módulo Engagement para consultar e-mails de content_admin
 * ativos — não importa `modules/auth/infrastructure` diretamente (mantém o
 * limite de módulo do Clean Architecture, ver apps/api/CLAUDE.md e o mesmo
 * padrão já usado por escalacoes/domain/services/user-directory.port.ts).
 */
export interface ContentAdminDirectoryPort {
  /** `role IN ('content_admin', 'super_admin')` e `isActive: true`. */
  listActiveContentAdminEmails(): Promise<string[]>
}
